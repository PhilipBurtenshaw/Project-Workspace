"""
Add Subresource Integrity (SRI) hashes to CDN <script> and <link rel="stylesheet"> tags
in every .html file under this folder (the _backup_* folders are skipped).

For each pinned CDN URL (unpkg, cdnjs, jsDelivr) it downloads the file once, computes a
sha384 hash, and adds  integrity="sha384-..." crossorigin="anonymous"  to the tag.

  - Tags that already have an integrity attribute are checked, not overwritten:
    a mismatch is reported so you can decide.
  - Unpinned URLs (e.g. topojson-client@3) are listed but NOT hashed, because the
    file behind them can change and would then be blocked by the browser. Pin them
    first (PINS below does that automatically for known ones).
  - Google Fonts links are ignored (their CSS varies per browser).

Usage (from the "Phyton Projects" folder):
    pip install requests
    python add_sri.py            # dry run: shows what would change
    python add_sri.py --apply    # writes the changes
"""
import argparse
import base64
import hashlib
import re
from pathlib import Path

import requests

ROOT = Path(__file__).parent
CDN = re.compile(r"^https://(unpkg\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)/", re.I)
# Exact versions for URLs that only pin a major version
PINS = {
    "https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js":
        "https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js",
}
TAG = re.compile(r"<(script|link)\b[^>]*>", re.I)
PINNED = re.compile(r"@\d+\.\d+\.\d+|/\d+\.\d+\.\d+/|/r\d+/", re.I)
UA = {"User-Agent": "sri-adder/1.0"}
_cache = {}


def sri_for(url, algo="sha384"):
    if url not in _cache:
        r = requests.get(url, headers=UA, timeout=60)
        r.raise_for_status()
        _cache[url] = r.content
    return f"{algo}-" + base64.b64encode(hashlib.new(algo, _cache[url]).digest()).decode()


def attr(tag, name):
    """Value of attribute `name` in `tag`, whether double- or single-quoted."""
    m = re.search(rf"""(?<![\w-]){name}\s*=\s*(?:"([^"]*)"|'([^']*)')""", tag, re.I)
    if not m:
        return None
    return m.group(1) if m.group(1) is not None else m.group(2)


def process(text, path, report):
    def repl(m):
        tag = m.group(0)
        kind = m.group(1).lower()
        url = attr(tag, "src" if kind == "script" else "href")
        if not url or not CDN.match(url):
            return tag
        if kind == "link" and "stylesheet" not in (attr(tag, "rel") or "").lower():
            return tag
        new_url = PINS.get(url, url)
        if not PINNED.search(new_url):
            report.append(f"  UNPINNED, skipped: {url}  ({path.name})")
            return tag
        existing = attr(tag, "integrity")
        algo = existing.split("-", 1)[0] if existing and existing.split("-", 1)[0] in ("sha256", "sha384", "sha512") else "sha384"
        try:
            digest = sri_for(new_url, algo)
        except requests.RequestException as e:
            report.append(f"  DOWNLOAD FAILED: {new_url} ({e})")
            return tag
        if existing:
            if existing != digest:
                report.append(f"  MISMATCH in {path.name}: {new_url}\n      file has {existing}\n      expected {digest}")
            return tag
        if new_url != url:
            tag = tag.replace(url, new_url)
            report.append(f"  pinned {url} -> {new_url}")
        extra = f' integrity="{digest}"' + ("" if re.search(r"\bcrossorigin\b", tag, re.I) else ' crossorigin="anonymous"')
        report.append(f"  + {path.name}: {new_url}")
        end = "/>" if tag.endswith("/>") else ">"
        return tag[: -len(end)].rstrip() + extra + (" />" if end == "/>" else ">")
    return TAG.sub(repl, text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    changed = 0
    for path in sorted(ROOT.rglob("*.html")):
        if any(part.startswith("_backup") for part in path.parts):
            continue
        # newline="" keeps the file's own line endings (CRLF or LF) untouched
        with open(path, encoding="utf-8", newline="") as f:
            text = f.read()
        report = []
        new = process(text, path, report)
        if report:
            print(path.relative_to(ROOT))
            print("\n".join(report))
        if new != text:
            changed += 1
            if args.apply:
                with open(path, "w", encoding="utf-8", newline="") as f:
                    f.write(new)
    print(f"\n{changed} file(s) {'updated' if args.apply else 'would change'}."
          + ("" if args.apply else "  Re-run with --apply to write."))


if __name__ == "__main__":
    main()
