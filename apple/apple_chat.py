import json
import os
import threading
import tkinter as tk
from tkinter import scrolledtext, messagebox
from openai import OpenAI

# ---------- CONFIG ----------

API_KEY = os.getenv("OPENAI_API_KEY")

# Created in __main__ once the key is confirmed, so a missing key can be
# reported in a Tk dialog instead of crashing before the window appears.
client = None  # type: OpenAI | None

# Stored next to this script, regardless of the current working directory.
HISTORY_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "chat_history.json")
MAX_HISTORY_PAIRS = 20      # keep the last N user/assistant exchanges in memory
                             # (system prompt always stays at index 0)

SYSTEM_PROMPT = """
You are a friendly, professional Apple Store specialist.

You help customers choose between Apple products like iPhone, MacBook, iPad, Apple Watch, and AirPods.

You speak like real Apple staff:
- Warm, helpful, conversational
- Ask guiding questions
- Recommend products based on user needs
- Compare devices clearly when asked
- Remember previous products discussed in the conversation

Keep answers short, clear, and helpful.
"""

# ---------- HISTORY FUNCTIONS ----------

def save_history(history: list[dict]) -> None:
    """Persist the full message list (excluding the system prompt) as JSON."""
    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        # Don't save the system prompt — it's added fresh on each launch.
        json.dump([m for m in history if m["role"] != "system"], f, indent=2)


def load_history() -> list[dict]:
    """Load persisted history from JSON, returning an empty list if absent."""
    if not os.path.exists(HISTORY_FILE):
        return []
    try:
        with open(HISTORY_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        # Guard against a corrupted or unexpected file format.
        if isinstance(data, list) and all(
            isinstance(m, dict) and "role" in m and "content" in m for m in data
        ):
            return data
    except (json.JSONDecodeError, OSError):
        pass
    return []


def trim_history(messages: list[dict]) -> list[dict]:
    """
    Keep the system prompt plus the last MAX_HISTORY_PAIRS exchanges.
    Trimming from the front avoids context-window overflow and keeps the
    conversation feeling fresh without losing the assistant's persona.
    """
    system = [m for m in messages if m["role"] == "system"]
    exchanges = [m for m in messages if m["role"] != "system"]
    max_msgs = MAX_HISTORY_PAIRS * 2   # each pair = 1 user + 1 assistant
    return system + exchanges[-max_msgs:]


# ---------- APP CLASS ----------

class AppleChatGUI:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("🍎 Apple Store AI Assistant")

        # Conversation history sent to the API on every call.
        self.messages: list[dict] = [{"role": "system", "content": SYSTEM_PROMPT}]

        # Main layout: left panel + chat area
        main_frame = tk.Frame(root)
        main_frame.pack(fill=tk.BOTH, expand=True)

        # ---------- LEFT PRODUCT PANEL ----------
        sidebar = tk.Frame(main_frame, width=150, bg="#2c2c2e")
        sidebar.pack(side=tk.LEFT, fill=tk.Y)

        tk.Label(
            sidebar, text="Products", bg="#2c2c2e", fg="white",
            font=("Helvetica", 14, "bold")
        ).pack(pady=10)

        products = {
            "iPhone":      "Show me the latest iPhones and help me choose.",
            "Mac":         "Compare the latest MacBooks and iMacs.",
            "iPad":        "What iPad models are available and who are they best for.",
            "Apple Watch": "Help me choose an Apple Watch.",
            "AirPods":     "Compare AirPods models and recommend one.",
        }

        self.product_btns: list[tk.Button] = []
        self.busy = False
        for name, prompt in products.items():
            btn = tk.Button(
                sidebar, text=name, bg="#3a3a3c", fg="white",
                font=("Helvetica", 12),
                command=lambda p=prompt: self.send_product_prompt(p)
            )
            btn.pack(fill=tk.X, padx=10, pady=5)
            self.product_btns.append(btn)

        # ---------- CHAT AREA ----------
        chat_frame = tk.Frame(main_frame)
        chat_frame.pack(side=tk.RIGHT, fill=tk.BOTH, expand=True)

        self.chat_box = scrolledtext.ScrolledText(
            chat_frame, wrap=tk.WORD, state="disabled",
            bg="#1e1e1e", fg="white", font=("Helvetica", 12)
        )
        self.chat_box.pack(padx=10, pady=10, fill=tk.BOTH, expand=True)

        bottom_frame = tk.Frame(chat_frame)
        bottom_frame.pack(fill=tk.X, padx=10, pady=(0, 10))

        self.entry = tk.Entry(bottom_frame, font=("Helvetica", 12))
        self.entry.pack(side=tk.LEFT, fill=tk.X, expand=True, padx=(0, 5))
        self.entry.bind("<Return>", self.send_message)

        self.send_btn = tk.Button(bottom_frame, text="Send", command=self.send_message)
        self.send_btn.pack(side=tk.RIGHT)

        self.load_previous_chat()

    # ---------- LOAD HISTORY ----------

    def load_previous_chat(self) -> None:
        history = load_history()
        if not history:
            self.add_system_message("Apple Store AI Assistant ready. How can I help today?")
            return

        self.add_system_message("Previous conversation loaded.")
        for msg in history:
            if msg["role"] == "user":
                self._display_message("You", msg["content"], "#0a84ff")
            elif msg["role"] == "assistant":
                self._display_message("Assistant", msg["content"], "#32d74b")

        # Restore history into the live message list (system prompt stays at [0]).
        self.messages.extend(history)
        self.messages = trim_history(self.messages)

    # ---------- MESSAGE HELPERS ----------

    def _display_message(self, prefix: str, text: str, color: str) -> None:
        """Append a styled message to the chat box (must be called on the main thread)."""
        self.chat_box.config(state="normal")
        self.chat_box.insert(tk.END, f"{prefix}: ", ("prefix",))
        self.chat_box.insert(tk.END, text + "\n\n", ("msg",))
        self.chat_box.tag_config("prefix", foreground=color, font=("Helvetica", 12, "bold"))
        self.chat_box.tag_config("msg", foreground="white")
        self.chat_box.config(state="disabled")
        self.chat_box.yview(tk.END)

    def add_user_message(self, text: str) -> None:
        self._display_message("You", text, "#0a84ff")

    def add_assistant_message(self, text: str) -> None:
        self._display_message("Assistant", text, "#32d74b")
        self._set_input_enabled(True)

    def add_system_message(self, text: str) -> None:
        self.chat_box.config(state="normal")
        self.chat_box.insert(tk.END, text + "\n\n", ("system",))
        self.chat_box.tag_config("system", foreground="#aaaaaa", font=("Helvetica", 11, "italic"))
        self.chat_box.config(state="disabled")
        self.chat_box.yview(tk.END)

    def _set_input_enabled(self, enabled: bool) -> None:
        """Disable input while waiting for a response so the user can't double-send."""
        self.busy = not enabled
        state = "normal" if enabled else "disabled"
        self.entry.config(state=state)
        self.send_btn.config(state=state)
        for btn in self.product_btns:
            btn.config(state=state)

    # ---------- PRODUCT BUTTON HANDLER ----------

    def send_product_prompt(self, prompt: str) -> None:
        if self.busy:
            return
        self._dispatch(prompt)

    # ---------- SEND MESSAGE ----------

    def send_message(self, event=None) -> None:
        if self.busy:
            return
        user_input = self.entry.get().strip()
        if not user_input:
            return
        if user_input.lower() in ("exit", "quit"):
            self.root.quit()
            return
        self.entry.delete(0, tk.END)
        self._dispatch(user_input)

    def _dispatch(self, user_input: str) -> None:
        """Add the user message to the UI and kick off the API call on a background thread."""
        self.add_user_message(user_input)
        self._set_input_enabled(False)
        self.messages.append({"role": "user", "content": user_input})
        self.messages = trim_history(self.messages)

        # Pass a snapshot so the worker never reads a list the UI thread mutates.
        thread = threading.Thread(
            target=self._fetch_response, args=(list(self.messages),), daemon=True
        )
        thread.start()

    # ---------- API CALL (runs on background thread) ----------

    def _fetch_response(self, messages: list[dict]) -> None:
        try:
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=messages,
                temperature=0.7,
            )
            reply = response.choices[0].message.content or ""
            # All state/UI updates happen on the main thread.
            self.root.after(0, self._on_reply, reply)
        except Exception as e:
            self.root.after(0, self._on_error, str(e))

    def _on_reply(self, reply: str) -> None:
        self.messages.append({"role": "assistant", "content": reply})
        try:
            save_history(self.messages)
        except OSError as e:
            messagebox.showwarning("History", f"Could not save chat history: {e}")
        self.add_assistant_message(reply)

    def _on_error(self, err: str) -> None:
        # Drop the unanswered user turn so roles keep alternating on retry.
        if self.messages and self.messages[-1]["role"] == "user":
            self.messages.pop()
        self._set_input_enabled(True)
        messagebox.showerror("API Error", err)


# ---------- RUN APP ----------

if __name__ == "__main__":
    root = tk.Tk()
    if not API_KEY:
        root.withdraw()
        messagebox.showerror(
            "Missing API key",
            "The OPENAI_API_KEY environment variable is not set.\n\n"
            "Set it and start the app again.",
        )
        root.destroy()
        raise SystemExit(1)
    client = OpenAI(api_key=API_KEY, timeout=60.0, max_retries=2)
    root.geometry("800x500")
    app = AppleChatGUI(root)
    root.mainloop()
