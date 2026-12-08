import { useState, useMemo } from "react";

// ---- design tokens ----
// bg graphite #17181B, panel #1F2124, hairline #262626
// text primary #F5F5F5, text dim #8C9096
// signal-low (keep) #34D399, signal-mid (consider) #FBBF24, signal-high (upgrade) #F87171
// accent (neutral UI) #6E9BFF

const DEVICE_TYPES = [
  {
    id: "iphone",
    label: "iPhone",
    hasBattery: true,
    latest: "iPhone 17 / 17 Pro",
    note: "New iPhones usually arrive each September, so check Apple's current lineup before buying — it may be newer than listed here.",
  },
  {
    id: "ipad",
    label: "iPad",
    hasBattery: true,
    latest: "iPad Pro (M5)",
    note: null,
  },
  {
    id: "mac-laptop",
    label: "Mac laptop",
    hasBattery: true,
    latest: "MacBook Pro / Air (M5)",
    note: "Mac laptops are refreshed periodically — check Apple's current lineup for anything newer than listed here.",
  },
  {
    id: "mac-desktop",
    label: "Mac desktop",
    hasBattery: false,
    latest: "Mac mini / Studio / iMac (M4)",
    note: "Mac desktops are refreshed periodically — check Apple's current lineup for anything newer than listed here.",
  },
  {
    id: "watch",
    label: "Apple Watch",
    hasBattery: true,
    latest: "Apple Watch Series 11",
    note: null,
  },
  {
    id: "airpods",
    label: "AirPods",
    hasBattery: true,
    latest: "AirPods Pro 3",
    note: "AirPods are updated on an irregular schedule — check Apple's current lineup before buying.",
  },
  {
    id: "appletv",
    label: "Apple TV",
    hasBattery: false,
    latest: "Apple TV 4K (2022)",
    note: "Apple TV hardware is updated infrequently — check whether a newer model has been released since this guide was written.",
  },
  {
    id: "homepod",
    label: "HomePod",
    hasBattery: false,
    latest: "HomePod / HomePod mini",
    note: "HomePod hardware is updated infrequently — check whether a newer model has been released since this guide was written.",
  },
];

const MODEL_OPTIONS = {
  iphone: [
    "iPhone 17 Pro Max / 17 Pro",
    "iPhone 17 / 17 Air",
    "iPhone 16 Pro Max / 16 Pro",
    "iPhone 16 / 16 Plus / 16e",
    "iPhone 15 Pro Max / 15 Pro",
    "iPhone 15 / 15 Plus",
    "iPhone 14 series",
    "iPhone 13 series",
    "iPhone 12 series",
    "iPhone 11 series",
    "iPhone SE (any generation)",
    "Older than iPhone 11",
  ],
};

const IPHONE_GEN = {
  "iPhone 17 Pro Max / 17 Pro": 17,
  "iPhone 17 / 17 Air": 17,
  "iPhone 16 Pro Max / 16 Pro": 16,
  "iPhone 16 / 16 Plus / 16e": 16,
  "iPhone 15 Pro Max / 15 Pro": 15,
  "iPhone 15 / 15 Plus": 15,
  "iPhone 14 series": 14,
  "iPhone 13 series": 13,
  "iPhone 12 series": 12,
  "iPhone 11 series": 11,
  "iPhone SE (any generation)": 12,
  "Older than iPhone 11": 9,
};

const PAIN_POINTS = [
  { id: "battery", label: "Battery doesn't last the day", weight: 18, applies: ["iphone", "ipad", "mac-laptop", "watch", "airpods"] },
  { id: "speed", label: "Feels slow / laggy", weight: 16, applies: ["iphone", "ipad", "mac-laptop", "mac-desktop", "appletv"] },
  { id: "storage", label: "Constantly out of storage", weight: 10, applies: ["iphone", "ipad", "mac-laptop", "mac-desktop", "appletv"] },
  { id: "software", label: "Missing the newest OS / Siri features", weight: 8, applies: ["iphone", "ipad", "mac-laptop", "mac-desktop", "watch", "appletv", "homepod"] },
  { id: "damage", label: "Physical damage or unreliable hardware", weight: 20, applies: ["iphone", "ipad", "mac-laptop", "mac-desktop", "watch", "airpods", "appletv", "homepod"] },
  { id: "camera", label: "Camera isn't good enough anymore", weight: 8, applies: ["iphone", "ipad", "mac-laptop"] },
  { id: "accessory", label: "Can't use a feature I want (5G, USB‑C, Wi‑Fi 7, etc.)", weight: 10, applies: ["iphone", "ipad", "mac-laptop", "mac-desktop", "watch", "appletv", "homepod"] },
  { id: "audio", label: "Sound quality isn't cutting it anymore", weight: 10, applies: ["airpods", "homepod"] },
  { id: "smarthome", label: "Doesn't keep up with smart-home / Siri requests", weight: 10, applies: ["appletv", "homepod"] },
];

const AGE_OPTIONS = [
  { id: "0-1", label: "Under 1 year", score: 2 },
  { id: "1-2", label: "1–2 years", score: 10 },
  { id: "2-3", label: "2–3 years", score: 22 },
  { id: "3-4", label: "3–4 years", score: 32 },
  { id: "4-5", label: "4–5 years", score: 42 },
  { id: "5+", label: "5+ years", score: 50 },
];

const BUDGET_OPTIONS = [
  { id: "tight", label: "I'd rather not spend right now", mod: -18 },
  { id: "ok", label: "I could, if it's worth it", mod: 0 },
  { id: "ready", label: "I'm ready to spend on the right device", mod: 10 },
];

const USAGE_OPTIONS = [
  { id: "light", label: "Light — texts, browsing, email", mult: 0.8 },
  { id: "medium", label: "Medium — work apps, photos, streaming", mult: 1.0 },
  { id: "heavy", label: "Heavy — gaming, editing, always-on", mult: 1.25 },
];

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function Gauge({ score }) {
  const pct = clamp(score, 0, 100);
  const angle = (pct / 100) * 270 - 135; // -135 to 135
  const color =
    pct < 34 ? "#34D399" : pct < 67 ? "#FBBF24" : "#F87171";

  const r = 84;
  const cx = 100;
  const cy = 100;
  const startAngle = -135;
  const endAngle = 135;

  const polarToCartesian = (cx, cy, r, angleDeg) => {
    const a = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  };

  const describeArc = (cx, cy, r, a0, a1) => {
    const start = polarToCartesian(cx, cy, r, a1);
    const end = polarToCartesian(cx, cy, r, a0);
    const largeArc = a1 - a0 <= 180 ? "0" : "1";
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
  };

  const progressAngle = startAngle + (pct / 100) * (endAngle - startAngle);
  const needle = polarToCartesian(cx, cy, r - 14, angle);

  return (
    <svg viewBox="0 0 200 160" className="w-full max-w-xs mx-auto">
      <path
        d={describeArc(cx, cy, r, startAngle, endAngle)}
        fill="none"
        stroke="#262626"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path
        d={describeArc(cx, cy, r, startAngle, progressAngle)}
        fill="none"
        stroke={color}
        strokeWidth="14"
        strokeLinecap="round"
        style={{ transition: "all 0.5s ease" }}
      />
      <line
        x1={cx}
        y1={cy}
        x2={needle.x}
        y2={needle.y}
        stroke="#F5F5F5"
        strokeWidth="2.5"
        strokeLinecap="round"
        style={{ transition: "all 0.5s ease" }}
      />
      <circle cx={cx} cy={cy} r="5" fill="#F5F5F5" />
      <text
        x={cx}
        y={cy + 38}
        textAnchor="middle"
        fill={color}
        fontSize="30"
        fontWeight="700"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {Math.round(pct)}
      </text>
    </svg>
  );
}

function Pill({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={!!active}
      onClick={onClick}
      className={`px-3.5 py-2 rounded-full text-sm border transition-colors text-left ${
        active
          ? "bg-neutral-100 text-neutral-950 border-neutral-100"
          : "bg-transparent text-neutral-300 border-neutral-700 hover:border-neutral-500"
      }`}
    >
      {children}
    </button>
  );
}

export default function UpgradeAdvisor() {
  const [device, setDevice] = useState(null);
  const [model, setModel] = useState(null);
  const [age, setAge] = useState(null);
  const [battery, setBattery] = useState(85);
  const [pains, setPains] = useState([]);
  const [budget, setBudget] = useState(null);
  const [usage, setUsage] = useState(null);
  const [step, setStep] = useState(0);

  const togglePain = (id) => {
    setPains((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const dtypeSel = DEVICE_TYPES.find((d) => d.id === device);
  const hasBattery = dtypeSel ? dtypeSel.hasBattery : true;
  const hasModelList = device ? !!MODEL_OPTIONS[device] : false;

  const ready = device && (!hasModelList || model) && age && budget && usage;

  const result = useMemo(() => {
    if (!ready) return null;

    const ageScore = AGE_OPTIONS.find((a) => a.id === age)?.score ?? 0;
    const batteryPenalty = battery < 80 ? (80 - battery) * 0.9 : 0;
    const painScore = pains.reduce((sum, id) => {
      const p = PAIN_POINTS.find((pp) => pp.id === id);
      return sum + (p ? p.weight : 0);
    }, 0);
    const budgetMod = BUDGET_OPTIONS.find((b) => b.id === budget)?.mod ?? 0;
    const usageMult = USAGE_OPTIONS.find((u) => u.id === usage)?.mult ?? 1;

    const gen = model && IPHONE_GEN[model] ? IPHONE_GEN[model] : null;
    const genGap = gen ? 17 - gen : 0;
    const genScore = genGap > 0 ? clamp(genGap * 6, 0, 30) : 0;

    let raw = (ageScore + batteryPenalty + painScore + genScore) * usageMult + budgetMod;
    raw = clamp(raw, 0, 100);

    let verdict, headline, color;
    if (raw < 34) {
      verdict = "keep";
      headline = "Keep what you've got";
      color = "#34D399";
    } else if (raw < 67) {
      verdict = "consider";
      headline = "Worth watching, not urgent";
      color = "#FBBF24";
    } else {
      verdict = "upgrade";
      headline = "Time to upgrade";
      color = "#F87171";
    }

    const reasons = [];
    if (genGap >= 2) reasons.push(`Your ${model} is ${genGap} generations behind the current iPhone 17 lineup — that's usually where speed, camera, and battery gaps become obvious.`);
    if (ageScore >= 32) reasons.push("Your device is old enough that support and performance headroom are shrinking.");
    if (batteryPenalty > 5) reasons.push(`Battery health around ${battery}% means noticeably shorter runtime and possible slowdowns.`);
    if (pains.includes("damage")) reasons.push("Physical damage tends to get worse, not better — this one carries real weight.");
    if (pains.includes("battery") && batteryPenalty <= 5) reasons.push("You're feeling battery drain day to day, even if health numbers look okay.");
    if (pains.includes("speed")) reasons.push("Everyday sluggishness is one of the clearest signs a device is falling behind its workload.");
    if (pains.includes("storage")) reasons.push("Chronic storage pressure quietly costs you time and photos you can't save.");
    if (pains.includes("software")) reasons.push("Missing OS features matters more the longer you'd own the current device.");
    if (pains.includes("accessory")) reasons.push("A missing hardware feature (port, connectivity, etc.) won't be fixed by an update.");
    if (pains.includes("audio")) reasons.push("Audio quality is largely a hardware limit — new drivers or chips are the real fix.");
    if (pains.includes("smarthome")) reasons.push("The newer Siri and smart-home features are tied to newer chips, so this won't improve with a software update alone.");
    if (usage === "heavy") reasons.push("Heavy daily use amplifies every one of these issues.");
    if (budget === "tight") reasons.push("You'd rather not spend right now — that's a real constraint worth respecting even if the device is aging.");
    if (budget === "ready" && raw >= 40) reasons.push("You're financially ready, which removes the biggest reason to wait.");
    if (reasons.length === 0) reasons.push("Nothing here points to urgency — your device still fits how you use it.");

    const dtype = DEVICE_TYPES.find((d) => d.id === device);
    const timingNote = dtype?.note || null;

    return { raw, verdict, headline, color, reasons, timingNote, dtype };
  }, [ready, device, model, age, battery, pains, budget, usage]);

  const availablePains = device
    ? PAIN_POINTS.filter((p) => p.applies.includes(device))
    : PAIN_POINTS;

  const steps = [
    { key: "device", label: "Device" },
    ...(hasModelList ? [{ key: "model", label: "Model" }] : []),
    { key: "age", label: "Age" },
    ...(hasBattery ? [{ key: "battery", label: "Battery" }] : []),
    { key: "pains", label: "Pain points" },
    { key: "context", label: "Budget & use" },
  ];

  const canAdvanceMap = {
    device: !!device,
    model: hasModelList ? !!model : true,
    age: !!age,
    battery: true,
    pains: true,
    context: !!budget && !!usage,
  };
  const canAdvance = steps.map((s) => canAdvanceMap[s.key]);
  const currentKey = steps[Math.min(step, steps.length - 1)]?.key;
  // Only reveal the verdict once the user has pressed "See my result"
  const showResult = !!result && step >= steps.length;

  return (
    <div className="min-h-screen w-full bg-neutral-950 text-neutral-100 font-sans flex justify-center px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-8">
          <div className="text-xs tracking-[0.2em] uppercase text-neutral-400 mb-2">
            Device readout
          </div>
          <h1 className="text-3xl font-bold tracking-tight leading-tight">
            Should you upgrade?
          </h1>
          <p className="text-neutral-400 mt-2 text-sm leading-relaxed">
            Answer a few questions about your current device. No spec-sheet
            comparisons — just whether upgrading actually makes sense for you.
          </p>
        </div>

        {!showResult && (
          <div className="space-y-6">
            {/* progress hairline */}
            <div className="flex gap-1.5 mb-2">
              {steps.map((s, i) => (
                <div
                  key={s.key}
                  className={`h-[3px] flex-1 rounded-full ${
                    i <= step ? "bg-blue-500" : "bg-neutral-800"
                  }`}
                />
              ))}
            </div>

            {currentKey === "device" && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
                <div className="text-sm text-neutral-400 mb-3">What device is this about?</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {DEVICE_TYPES.map((d) => (
                    <Pill
                      key={d.id}
                      active={device === d.id}
                      onClick={() => {
                        setDevice(d.id);
                        setModel(null);
                        setPains([]);
                        setBattery(d.hasBattery ? 85 : 100);
                      }}
                    >
                      {d.label}
                    </Pill>
                  ))}
                </div>
                {device && (
                  <div className="text-xs text-neutral-400 mt-4 leading-relaxed">
                    Latest when this guide was written: {DEVICE_TYPES.find((d) => d.id === device)?.latest}.
                    {DEVICE_TYPES.find((d) => d.id === device)?.note ? (
                      <span> {DEVICE_TYPES.find((d) => d.id === device)?.note}</span>
                    ) : null}
                  </div>
                )}
              </div>
            )}

            {currentKey === "model" && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
                <div className="text-sm text-neutral-400 mb-3">
                  Which {DEVICE_TYPES.find((d) => d.id === device)?.label} do you have?
                </div>
                <div className="flex flex-col gap-2">
                  {MODEL_OPTIONS[device]?.map((m) => (
                    <Pill key={m} active={model === m} onClick={() => setModel(m)}>
                      {m}
                    </Pill>
                  ))}
                </div>
              </div>
            )}

            {currentKey === "age" && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
                <div className="text-sm text-neutral-400 mb-3">How old is it?</div>
                <div className="flex flex-col gap-2">
                  {AGE_OPTIONS.map((a) => (
                    <Pill key={a.id} active={age === a.id} onClick={() => setAge(a.id)}>
                      {a.label}
                    </Pill>
                  ))}
                </div>
              </div>
            )}

            {currentKey === "battery" && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
                <div className="text-sm text-neutral-400 mb-1">Battery health</div>
                <div className="text-xs text-neutral-500 mb-4">
                  Settings → Battery → Battery Health, if you have it handy.
                </div>
                <input
                  type="range"
                  aria-label="Battery health percent"
                  min={50}
                  max={100}
                  value={battery}
                  onChange={(e) => setBattery(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
                <div className="flex justify-between text-xs text-neutral-400 mt-2">
                  <span>50%</span>
                  <span className="text-neutral-100 text-base font-semibold tabular-nums">{battery}%</span>
                  <span>100%</span>
                </div>
              </div>
            )}

            {currentKey === "pains" && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
                <div className="text-sm text-neutral-400 mb-3">
                  What's actually bothering you? (pick any)
                </div>
                <div className="flex flex-wrap gap-2">
                  {availablePains.map((p) => (
                    <Pill key={p.id} active={pains.includes(p.id)} onClick={() => togglePain(p.id)}>
                      {p.label}
                    </Pill>
                  ))}
                </div>
              </div>
            )}

            {currentKey === "context" && (
              <div className="space-y-4">
                <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
                  <div className="text-sm text-neutral-400 mb-3">Budget comfort right now</div>
                  <div className="flex flex-col gap-2">
                    {BUDGET_OPTIONS.map((b) => (
                      <Pill key={b.id} active={budget === b.id} onClick={() => setBudget(b.id)}>
                        {b.label}
                      </Pill>
                    ))}
                  </div>
                </div>
                <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
                  <div className="text-sm text-neutral-400 mb-3">How hard do you use it?</div>
                  <div className="flex flex-col gap-2">
                    {USAGE_OPTIONS.map((u) => (
                      <Pill key={u.id} active={usage === u.id} onClick={() => setUsage(u.id)}>
                        {u.label}
                      </Pill>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-between pt-2">
              <button
                onClick={() => setStep((s) => clamp(s - 1, 0, steps.length - 1))}
                className={`text-sm text-neutral-400 px-2 py-2 ${step === 0 ? "invisible" : ""}`}
              >
                ← Back
              </button>
              {step < steps.length - 1 ? (
                <button
                  disabled={!canAdvance[step]}
                  onClick={() => setStep((s) => clamp(s + 1, 0, steps.length - 1))}
                  className="bg-blue-500 disabled:bg-neutral-800 disabled:text-neutral-500 text-neutral-950 font-medium px-5 py-2.5 rounded-full text-sm transition-colors"
                >
                  Next →
                </button>
              ) : (
                <button
                  disabled={!canAdvance[step]}
                  onClick={() => setStep(steps.length)}
                  className="bg-neutral-100 disabled:bg-neutral-800 disabled:text-neutral-500 text-neutral-950 font-semibold px-5 py-2.5 rounded-full text-sm transition-colors"
                >
                  See my result
                </button>
              )}
            </div>
          </div>
        )}

        {showResult && (
          <div className="space-y-5">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 text-center">
              <Gauge score={result.raw} />
              <div
                className="text-xl font-bold mt-2"
                style={{ color: result.color }}
              >
                {result.headline}
              </div>
              <div className="text-xs text-neutral-400 mt-1">
                Upgrade signal: {Math.round(result.raw)} / 100
              </div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
              <div className="text-xs tracking-[0.15em] uppercase text-neutral-400 mb-3">
                Why
              </div>
              <ul className="space-y-2.5">
                {result.reasons.map((r, i) => (
                  <li key={i} className="text-sm text-neutral-300 flex gap-2.5 leading-relaxed">
                    <span className="text-neutral-500 mt-0.5">—</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>

            {result.timingNote && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
                <div className="text-xs tracking-[0.15em] uppercase text-neutral-400 mb-2">
                  Timing
                </div>
                <p className="text-sm text-neutral-300 leading-relaxed">
                  {result.timingNote}{" "}
                  {result.verdict !== "upgrade"
                    ? "If you're not in a rush, check what's newest now or wait for Apple's next announcement."
                    : "If your current device is damaged or unreliable, don't hold out for a future release — but if it's just aging, checking the newest models first could pay off."}
                </p>
              </div>
            )}

            <button
              onClick={() => {
                setStep(0);
                setDevice(null);
                setModel(null);
                setAge(null);
                setBattery(85);
                setPains([]);
                setBudget(null);
                setUsage(null);
              }}
              className="w-full text-sm text-neutral-400 hover:text-neutral-100 py-3 transition-colors"
            >
              Start over
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
