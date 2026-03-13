
import { useState, useEffect, useCallback } from "react";

const DAILY_TARGETS = {
  calories: 3200,
  protein: 160,
  carbs: 380,
  fat: 95,
  water: 3.5,
};

const FOOD_DB = {
  // Sehri staples
  "fig": { cal: 37, p: 0.4, c: 9.6, f: 0.1, unit: "piece" },
  "banana": { cal: 89, p: 1.1, c: 23, f: 0.3, unit: "piece" },
  "milk (cup)": { cal: 149, p: 8, c: 12, f: 8, unit: "cup" },
  "honey (tbsp)": { cal: 64, p: 0.1, c: 17.3, f: 0, unit: "tbsp" },
  "oats (tbsp)": { cal: 18, p: 0.7, c: 3, f: 0.4, unit: "tbsp" },
  "egg": { cal: 72, p: 6, c: 0.4, f: 5, unit: "piece" },
  "peanut butter (tbsp)": { cal: 94, p: 4, c: 3, f: 8, unit: "tbsp" },
  "bread slice": { cal: 79, p: 2.7, c: 15, f: 1, unit: "slice" },
  "yogurt (cup)": { cal: 100, p: 9, c: 12, f: 2, unit: "cup" },
  "dates (piece)": { cal: 23, p: 0.2, c: 6, f: 0, unit: "piece" },
  // Iftar / Dinner
  "beef ball (kofta)": { cal: 120, p: 9, c: 3, f: 8, unit: "piece" },
  "potato (medium)": { cal: 161, p: 4.3, c: 37, f: 0.2, unit: "piece" },
  "naan": { cal: 262, p: 9, c: 45, f: 5, unit: "piece" },
  "roti / chapati": { cal: 120, p: 3.5, c: 22, f: 2.5, unit: "piece" },
  "rice (cup)": { cal: 206, p: 4.3, c: 45, f: 0.4, unit: "cup" },
  "chicken curry (serving)": { cal: 280, p: 28, c: 8, f: 15, unit: "serving" },
  "beef curry (serving)": { cal: 320, p: 26, c: 6, f: 20, unit: "serving" },
  "lentil daal (cup)": { cal: 230, p: 18, c: 40, f: 1, unit: "cup" },
  "cold drink (330ml)": { cal: 139, p: 0, c: 35, f: 0, unit: "can" },
  "samosa": { cal: 132, p: 3.5, c: 17, f: 6, unit: "piece" },
  "pakora (2pcs)": { cal: 120, p: 3, c: 15, f: 5, unit: "2 pieces" },
  "fruit chaat (cup)": { cal: 80, p: 1, c: 20, f: 0.5, unit: "cup" },
  "rooh afza (glass)": { cal: 110, p: 0, c: 28, f: 0, unit: "glass" },
  "whey protein (scoop)": { cal: 120, p: 25, c: 3, f: 1.5, unit: "scoop" },
};

const MEAL_SLOTS = [
  { key: "sehri", label: "Sehri", emoji: "🌙", color: "#4B3F8F", light: "#EDE9FF" },
  { key: "iftar", label: "Iftar", emoji: "🌅", color: "#C45C1A", light: "#FFF0E6" },
  { key: "dinner", label: "Dinner", emoji: "🍽️", color: "#1A7A4A", light: "#E6F7EE" },
  { key: "snack", label: "Snack / Supplement", emoji: "💊", color: "#185FA5", light: "#E6F1FB" },
];

const todayKey = () => new Date().toISOString().split("T")[0];

function parseMealWithAI(text, callback) {
  const prompt = `You are a nutritionist AI. Parse this meal description and return ONLY a JSON array of food items.
Meal text: "${text}"

Return ONLY valid JSON array like this (no markdown, no explanation):
[
  {"name": "banana", "qty": 1, "cal": 89, "protein": 1.1, "carbs": 23, "fat": 0.3},
  {"name": "milk", "qty": 2, "cal": 298, "protein": 16, "carbs": 24, "fat": 16}
]

Rules:
- qty = number of servings (cups, pieces, tbsp as stated)  
- cal = TOTAL calories for that qty
- protein/carbs/fat = TOTAL grams for that qty
- Be accurate with Pakistani/South Asian foods like naan, roti, kofta, daal, nihari, biryani etc
- For compound dishes estimate reasonably
- Numbers should be realistic nutritional values`;

  fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }]
    })
  })
    .then(r => r.json())
    .then(data => {
      const text = data.content?.map(b => b.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      try {
        const items = JSON.parse(clean);
        callback(null, items);
      } catch {
        callback("Parse error", null);
      }
    })
    .catch(err => callback(err.message, null));
}

function MacroBar({ label, value, max, color }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
        <span style={{ fontSize: 12, color: "#666", fontFamily: "'DM Sans', sans-serif" }}>{label}</span>
        <span style={{ fontSize: 12, fontWeight: 600, color: pct >= 100 ? "#E04A2A" : "#333", fontFamily: "'DM Sans', sans-serif" }}>
          {Math.round(value)}g / {max}g
        </span>
      </div>
      <div style={{ height: 8, borderRadius: 8, background: "#EFEFEF", overflow: "hidden" }}>
        <div style={{
          height: "100%", borderRadius: 8,
          width: `${pct}%`,
          background: pct >= 100 ? "#E04A2A" : color,
          transition: "width 0.5s cubic-bezier(.4,0,.2,1)"
        }} />
      </div>
    </div>
  );
}

function CalRing({ current, target }) {
  const pct = Math.min(1, current / target);
  const r = 52, cx = 60, cy = 60;
  const circ = 2 * Math.PI * r;
  const dash = circ * pct;
  const color = pct >= 1 ? "#E04A2A" : pct >= 0.7 ? "#2E9E5B" : "#4B3F8F";
  return (
    <svg width="120" height="120" style={{ transform: "rotate(-90deg)" }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#EFEFEF" strokeWidth="10" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth="10"
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
        style={{ transition: "stroke-dasharray 0.6s cubic-bezier(.4,0,.2,1)" }} />
      <text x={cx} y={cy - 6} textAnchor="middle" dominantBaseline="middle"
        style={{ fill: color, fontSize: 18, fontWeight: 700, fontFamily: "'DM Sans', sans-serif", transform: "rotate(90deg)", transformOrigin: `${cx}px ${cy}px` }}>
        {Math.round(current)}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle"
        style={{ fill: "#999", fontSize: 11, fontFamily: "'DM Sans', sans-serif", transform: "rotate(90deg)", transformOrigin: `${cx}px ${cy}px` }}>
        kcal
      </text>
    </svg>
  );
}

export default function App() {
  const [logs, setLogs] = useState({});
  const [activeMeal, setActiveMeal] = useState("sehri");
  const [inputText, setInputText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState("");
  const [activeTab, setActiveTab] = useState("today");
  const [waterGlasses, setWaterGlasses] = useState(0);
  const [gymDone, setGymDone] = useState(false);
  const [bodyWeight, setBodyWeight] = useState("");

  const today = todayKey();

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ramadan_tracker_v1");
      if (saved) {
        const data = JSON.parse(saved);
        setLogs(data.logs || {});
        setWaterGlasses(data.water?.[today] || 0);
        setGymDone(data.gym?.[today] || false);
        setBodyWeight(data.weight?.[today] || "");
      }
    } catch {}
  }, []);

  const save = useCallback((newLogs, water, gym, weight) => {
    try {
      const existing = JSON.parse(localStorage.getItem("ramadan_tracker_v1") || "{}");
      localStorage.setItem("ramadan_tracker_v1", JSON.stringify({
        logs: newLogs,
        water: { ...(existing.water || {}), [today]: water },
        gym: { ...(existing.gym || {}), [today]: gym },
        weight: { ...(existing.weight || {}), [today]: weight },
      }));
    } catch {}
  }, [today]);

  const todayLog = logs[today] || { sehri: [], iftar: [], dinner: [], snack: [] };

  const totals = (dayLog) => {
    let cal = 0, p = 0, c = 0, f = 0;
    Object.values(dayLog).forEach(items =>
      items.forEach(item => {
        cal += item.cal || 0;
        p += item.protein || 0;
        c += item.carbs || 0;
        f += item.fat || 0;
      })
    );
    return { cal, p, c, f };
  };

  const { cal, p, c, f } = totals(todayLog);

  const addItems = (items) => {
    const newLog = {
      ...todayLog,
      [activeMeal]: [...(todayLog[activeMeal] || []), ...items]
    };
    const newLogs = { ...logs, [today]: newLog };
    setLogs(newLogs);
    save(newLogs, waterGlasses, gymDone, bodyWeight);
  };

  const removeItem = (meal, idx) => {
    const newLog = {
      ...todayLog,
      [meal]: todayLog[meal].filter((_, i) => i !== idx)
    };
    const newLogs = { ...logs, [today]: newLog };
    setLogs(newLogs);
    save(newLogs, waterGlasses, gymDone, bodyWeight);
  };

  const handleParse = () => {
    if (!inputText.trim()) return;
    setParsing(true);
    setParseError("");
    parseMealWithAI(inputText, (err, items) => {
      setParsing(false);
      if (err || !items) {
        setParseError("Couldn't parse — try being more specific (e.g. '2 naan, 1 cup rice')");
        return;
      }
      addItems(items);
      setInputText("");
    });
  };

  const quickAdd = (foodKey, qty) => {
    const f = FOOD_DB[foodKey];
    if (!f) return;
    addItems([{
      name: `${foodKey} ×${qty}`,
      qty, cal: Math.round(f.cal * qty),
      protein: Math.round(f.p * qty * 10) / 10,
      carbs: Math.round(f.c * qty * 10) / 10,
      fat: Math.round(f.f * qty * 10) / 10
    }]);
  };

  // Sehri shake quick add
  const addSehriShake = () => {
    const items = [
      { name: "fig ×2", cal: 74, protein: 0.8, carbs: 19.2, fat: 0.2 },
      { name: "milk ×2 cups", cal: 298, protein: 16, carbs: 24, fat: 16 },
      { name: "banana ×1", cal: 89, protein: 1.1, carbs: 23, fat: 0.3 },
      { name: "honey ×1 tbsp", cal: 64, protein: 0.1, carbs: 17.3, fat: 0 },
      { name: "oats ×3 tbsp", cal: 54, protein: 2.1, carbs: 9, fat: 1.2 },
    ];
    setActiveMeal("sehri");
    addItems(items);
  };

  const slot = MEAL_SLOTS.find(s => s.key === activeMeal);

  const history = Object.entries(logs)
    .filter(([k]) => k !== today)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 7)
    .map(([date, log]) => ({ date, ...totals(log) }));

  const calGoalPct = Math.round((cal / DAILY_TARGETS.calories) * 100);
  const proteinGoalPct = Math.round((p / DAILY_TARGETS.protein) * 100);

  return (
    <div style={{
      fontFamily: "'DM Sans', sans-serif",
      background: "#F7F5FF",
      minHeight: "100vh",
      padding: "0 0 40px 0"
    }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Syne:wght@700;800&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #2D1F6E 0%, #4B3F8F 60%, #6B4FBB 100%)",
        padding: "24px 20px 20px",
        color: "white"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", maxWidth: 480, margin: "0 auto" }}>
          <div>
            <div style={{ fontSize: 11, opacity: 0.7, letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>
              Ramadan Bulk Tracker 🌙
            </div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>
              {new Date().toLocaleDateString("en-PK", { weekday: "long", day: "numeric", month: "short" })}
            </div>
            <div style={{ marginTop: 6, fontSize: 13, opacity: 0.8 }}>
              22yrs · Bulking · Goal: 3200 kcal
            </div>
          </div>
          <CalRing current={cal} target={DAILY_TARGETS.calories} />
        </div>

        {/* Status pills */}
        <div style={{ display: "flex", gap: 8, maxWidth: 480, margin: "12px auto 0", flexWrap: "wrap" }}>
          {[
            { label: `Protein ${proteinGoalPct}%`, ok: p >= DAILY_TARGETS.protein * 0.8, emoji: "🥩" },
            { label: `${calGoalPct}% calories`, ok: calGoalPct >= 80, emoji: "🔥" },
            { label: gymDone ? "Gym ✓" : "Gym pending", ok: gymDone, emoji: "💪" },
          ].map(pill => (
            <div key={pill.label} style={{
              background: pill.ok ? "rgba(46,158,91,0.25)" : "rgba(255,255,255,0.15)",
              border: `1px solid ${pill.ok ? "rgba(46,158,91,0.5)" : "rgba(255,255,255,0.2)"}`,
              borderRadius: 20, padding: "4px 12px", fontSize: 12, color: "white"
            }}>
              {pill.emoji} {pill.label}
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", background: "white", borderBottom: "1px solid #EEE", maxWidth: 480, margin: "0 auto" }}>
        {[["today", "Today"], ["history", "History"], ["plan", "Bulk Plan"]].map(([key, label]) => (
          <button key={key} onClick={() => setActiveTab(key)} style={{
            flex: 1, padding: "12px 0", border: "none", background: "transparent", cursor: "pointer",
            fontSize: 13, fontWeight: activeTab === key ? 700 : 400, fontFamily: "'DM Sans', sans-serif",
            color: activeTab === key ? "#4B3F8F" : "#888",
            borderBottom: activeTab === key ? "2px solid #4B3F8F" : "2px solid transparent"
          }}>
            {label}
          </button>
        ))}
      </div>

      <div style={{ maxWidth: 480, margin: "0 auto", padding: "0 16px" }}>

        {activeTab === "today" && (
          <>
            {/* Macros */}
            <div style={{ background: "white", borderRadius: 16, padding: 16, marginTop: 16, boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 14, fontWeight: 700, marginBottom: 12, color: "#222" }}>
                Today's Macros
              </div>
              <MacroBar label="Protein" value={p} max={DAILY_TARGETS.protein} color="#4B3F8F" />
              <MacroBar label="Carbs" value={c} max={DAILY_TARGETS.carbs} color="#C45C1A" />
              <MacroBar label="Fat" value={f} max={DAILY_TARGETS.fat} color="#185FA5" />

              <div style={{ display: "grid", gridColumns: "1fr 1fr 1fr 1fr", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, marginTop: 14 }}>
                {[
                  { label: "Calories", val: Math.round(cal), target: DAILY_TARGETS.calories, unit: "kcal" },
                  { label: "Protein", val: Math.round(p), target: DAILY_TARGETS.protein, unit: "g" },
                  { label: "Carbs", val: Math.round(c), target: DAILY_TARGETS.carbs, unit: "g" },
                  { label: "Fat", val: Math.round(f), target: DAILY_TARGETS.fat, unit: "g" },
                ].map(stat => (
                  <div key={stat.label} style={{ background: "#F7F5FF", borderRadius: 10, padding: "10px 8px", textAlign: "center" }}>
                    <div style={{ fontSize: 17, fontWeight: 700, color: "#4B3F8F", fontFamily: "'Syne', sans-serif" }}>{stat.val}</div>
                    <div style={{ fontSize: 10, color: "#888", marginTop: 1 }}>{stat.unit} / {stat.target}</div>
                    <div style={{ fontSize: 10, color: "#AAA" }}>{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Water + Gym */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
              <div style={{ background: "white", borderRadius: 16, padding: 14, boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
                <div style={{ fontSize: 12, color: "#888", marginBottom: 6 }}>💧 Water (glasses)</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button onClick={() => { const w = Math.max(0, waterGlasses - 1); setWaterGlasses(w); save(logs, w, gymDone, bodyWeight); }}
                    style={{ width: 28, height: 28, border: "1px solid #DDD", borderRadius: 8, background: "white", cursor: "pointer", fontSize: 16 }}>−</button>
                  <span style={{ fontSize: 22, fontWeight: 700, color: "#185FA5", fontFamily: "'Syne', sans-serif", minWidth: 20, textAlign: "center" }}>{waterGlasses}</span>
                  <button onClick={() => { const w = waterGlasses + 1; setWaterGlasses(w); save(logs, w, gymDone, bodyWeight); }}
                    style={{ width: 28, height: 28, border: "1px solid #DDD", borderRadius: 8, background: "white", cursor: "pointer", fontSize: 16 }}>+</button>
                </div>
                <div style={{ fontSize: 10, color: "#BBB", marginTop: 4 }}>{(waterGlasses * 0.25).toFixed(1)}L / 3.5L</div>
              </div>
              <div style={{ background: "white", borderRadius: 16, padding: 14, boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
                <div style={{ fontSize: 12, color: "#888", marginBottom: 6 }}>💪 Gym today</div>
                <button onClick={() => { const g = !gymDone; setGymDone(g); save(logs, waterGlasses, g, bodyWeight); }}
                  style={{
                    width: "100%", padding: "8px 0", borderRadius: 10, border: "none", cursor: "pointer",
                    background: gymDone ? "#2E9E5B" : "#F0EDF9", color: gymDone ? "white" : "#4B3F8F",
                    fontWeight: 700, fontSize: 13, fontFamily: "'DM Sans', sans-serif",
                    transition: "all 0.2s"
                  }}>
                  {gymDone ? "✓ Done!" : "Mark Done"}
                </button>
                <input type="number" placeholder="Body weight kg" value={bodyWeight}
                  onChange={e => { setBodyWeight(e.target.value); save(logs, waterGlasses, gymDone, e.target.value); }}
                  style={{ marginTop: 6, width: "100%", border: "1px solid #EEE", borderRadius: 8, padding: "5px 8px", fontSize: 12, fontFamily: "'DM Sans', sans-serif", boxSizing: "border-box" }} />
              </div>
            </div>

            {/* Meal selector */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 6, marginTop: 16 }}>
              {MEAL_SLOTS.map(s => {
                const mealTotal = (todayLog[s.key] || []).reduce((a, i) => a + i.cal, 0);
                return (
                  <button key={s.key} onClick={() => setActiveMeal(s.key)} style={{
                    border: activeMeal === s.key ? `2px solid ${s.color}` : "2px solid transparent",
                    borderRadius: 12, padding: "10px 4px", background: activeMeal === s.key ? s.light : "white",
                    cursor: "pointer", transition: "all 0.15s", boxShadow: "0 1px 6px rgba(0,0,0,0.05)"
                  }}>
                    <div style={{ fontSize: 18 }}>{s.emoji}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: s.color, marginTop: 2 }}>{s.label}</div>
                    <div style={{ fontSize: 10, color: "#888" }}>{Math.round(mealTotal)} kcal</div>
                  </button>
                );
              })}
            </div>

            {/* Quick add for sehri shake */}
            {activeMeal === "sehri" && (
              <button onClick={addSehriShake} style={{
                width: "100%", marginTop: 10, padding: "10px 0", borderRadius: 12,
                border: "2px dashed #9B8FD8", background: "#F7F5FF", cursor: "pointer",
                fontSize: 13, color: "#4B3F8F", fontWeight: 600, fontFamily: "'DM Sans', sans-serif"
              }}>
                + Add Your Sehri Shake (2 figs, 2 cups milk, banana, honey, oats)
              </button>
            )}

            {/* AI input */}
            <div style={{ background: "white", borderRadius: 16, padding: 14, marginTop: 10, boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
              <div style={{ fontSize: 12, color: "#888", marginBottom: 8 }}>
                ✨ Describe what you ate — AI will calculate macros
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <input value={inputText} onChange={e => setInputText(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleParse()}
                  placeholder={`e.g. "2 beef kofta, 2 potato, 2 naan, cold drink"`}
                  style={{
                    flex: 1, border: "1px solid #E0DAF5", borderRadius: 10, padding: "10px 12px",
                    fontSize: 13, fontFamily: "'DM Sans', sans-serif", outline: "none",
                    background: "#FAFAFE"
                  }} />
                <button onClick={handleParse} disabled={parsing || !inputText.trim()} style={{
                  background: slot.color, color: "white", border: "none", borderRadius: 10,
                  padding: "10px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600,
                  fontFamily: "'DM Sans', sans-serif", opacity: parsing ? 0.6 : 1, whiteSpace: "nowrap"
                }}>
                  {parsing ? "..." : "Add"}
                </button>
              </div>
              {parseError && <div style={{ fontSize: 11, color: "#E04A2A", marginTop: 6 }}>{parseError}</div>}

              {/* Quick picks */}
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 11, color: "#AAA", marginBottom: 6 }}>Quick picks:</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                  {Object.keys(FOOD_DB).slice(0, 10).map(k => (
                    <button key={k} onClick={() => quickAdd(k, 1)} style={{
                      fontSize: 11, padding: "4px 10px", borderRadius: 20,
                      border: "1px solid #E0DAF5", background: "#F7F5FF", cursor: "pointer",
                      color: "#555", fontFamily: "'DM Sans', sans-serif"
                    }}>
                      {k}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Logged items */}
            {MEAL_SLOTS.map(s => {
              const items = todayLog[s.key] || [];
              if (!items.length) return null;
              return (
                <div key={s.key} style={{ background: "white", borderRadius: 16, padding: 14, marginTop: 10, boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: s.color, marginBottom: 8 }}>{s.emoji} {s.label}</div>
                  {items.map((item, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid #F5F5F5" }}>
                      <div>
                        <div style={{ fontSize: 13, color: "#333", fontWeight: 500 }}>{item.name}</div>
                        <div style={{ fontSize: 11, color: "#AAA" }}>
                          P: {Math.round(item.protein)}g · C: {Math.round(item.carbs)}g · F: {Math.round(item.fat)}g
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: s.color }}>{Math.round(item.cal)}</span>
                        <button onClick={() => removeItem(s.key, i)} style={{
                          background: "none", border: "none", cursor: "pointer", color: "#CCC", fontSize: 16, padding: 0
                        }}>×</button>
                      </div>
                    </div>
                  ))}
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#333", textAlign: "right", marginTop: 6 }}>
                    Total: {Math.round(items.reduce((a, i) => a + i.cal, 0))} kcal
                  </div>
                </div>
              );
            })}
          </>
        )}

        {activeTab === "history" && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, color: "#222", marginBottom: 12 }}>
              Last 7 Days
            </div>
            {history.length === 0 ? (
              <div style={{ background: "white", borderRadius: 16, padding: 40, textAlign: "center", color: "#AAA", fontSize: 14 }}>
                No history yet. Start logging today!
              </div>
            ) : history.map(({ date, cal, p, c, f }) => (
              <div key={date} style={{ background: "white", borderRadius: 14, padding: 14, marginBottom: 8, boxShadow: "0 1px 6px rgba(0,0,0,0.05)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#333" }}>
                      {new Date(date).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" })}
                    </div>
                    <div style={{ fontSize: 11, color: "#AAA", marginTop: 2 }}>
                      P: {Math.round(p)}g · C: {Math.round(c)}g · F: {Math.round(f)}g
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: cal >= DAILY_TARGETS.calories ? "#2E9E5B" : "#4B3F8F", fontFamily: "'Syne', sans-serif" }}>
                      {Math.round(cal)}
                    </div>
                    <div style={{ fontSize: 10, color: "#AAA" }}>/ {DAILY_TARGETS.calories} kcal</div>
                  </div>
                </div>
                <div style={{ marginTop: 8, height: 6, borderRadius: 6, background: "#EEE", overflow: "hidden" }}>
                  <div style={{
                    height: "100%", borderRadius: 6,
                    width: `${Math.min(100, (cal / DAILY_TARGETS.calories) * 100)}%`,
                    background: cal >= DAILY_TARGETS.calories ? "#2E9E5B" : "#4B3F8F"
                  }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "plan" && (
          <div style={{ marginTop: 16 }}>
            <div style={{ background: "linear-gradient(135deg, #2D1F6E, #4B3F8F)", borderRadius: 16, padding: 20, color: "white", marginBottom: 12 }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 16, fontWeight: 800, marginBottom: 4 }}>
                Your Ramadan Bulk Plan 💪
              </div>
              <div style={{ fontSize: 12, opacity: 0.8 }}>Age 22 · Bulking · Ramadan schedule</div>
            </div>

            {[
              {
                title: "🌙 Sehri (Pre-dawn meal)", color: "#4B3F8F", bg: "#EDE9FF",
                items: [
                  "Your shake: 2 figs + 2 cups milk + banana + honey + 3 tbsp oats = ~578 kcal, 27g protein",
                  "Add 2 eggs (scrambled) for +144 kcal, +12g protein",
                  "Optional: 1 tbsp peanut butter for extra fat/calories",
                  "Total Sehri target: 750–900 kcal, 40g+ protein"
                ]
              },
              {
                title: "🌅 Iftar (Break fast)", color: "#C45C1A", bg: "#FFF0E6",
                items: [
                  "Start with 3 dates + water (quick energy, sunnah)",
                  "Fruit chaat or light snack — don't overstuff immediately",
                  "Wait 20–30 min before main iftar meal",
                  "Traditional iftar: samosa, pakora, chaat = ~400–500 kcal",
                ]
              },
              {
                title: "🍽️ Dinner (Main bulk meal)", color: "#1A7A4A", bg: "#E6F7EE",
                items: [
                  "This is your BIGGEST meal — 1200–1500 kcal here",
                  "Beef/chicken curry + 2–3 naan + rice = excellent bulk combo",
                  "Your kofta dinner = ~1000 kcal (good, add more rice)",
                  "Always add a protein source — don't eat carbs alone"
                ]
              },
              {
                title: "💊 Supplements", color: "#185FA5", bg: "#E6F1FB",
                items: [
                  "Whey protein shake before sleep: +120 kcal, +25g protein",
                  "Creatine: 5g daily (any time) — critical for muscle retention",
                  "Multivitamin at Iftar — absorption is better with food",
                  "Casein protein (if available) before sleep is ideal for overnight muscle repair"
                ]
              },
              {
                title: "🏋️ Gym timing (IMPORTANT)", color: "#8B1A1A", bg: "#FFF0F0",
                items: [
                  "BEST: Train 2 hrs after Iftar (8–10pm) — energy is high, food digested",
                  "OK: Train right after Iftar (light pre-workout snack first)",
                  "AVOID: Training before Iftar (fasted + dehydrated = muscle breakdown)",
                  "Keep it 45–60 min max. Heavy compounds: squat, bench, deadlift, rows",
                  "You are NOT losing muscle from gym — you were training fasted. Fix the timing."
                ]
              },
            ].map(section => (
              <div key={section.title} style={{ background: "white", borderRadius: 14, padding: 14, marginBottom: 10, boxShadow: "0 1px 6px rgba(0,0,0,0.05)" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: section.color, marginBottom: 10 }}>{section.title}</div>
                {section.items.map((item, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                    <div style={{ width: 6, height: 6, borderRadius: 3, background: section.color, marginTop: 6, flexShrink: 0 }} />
                    <div style={{ fontSize: 12, color: "#444", lineHeight: 1.6 }}>{item}</div>
                  </div>
                ))}
              </div>
            ))}

            <div style={{ background: "#F7F5FF", borderRadius: 14, padding: 14, border: "1px solid #E0DAF5" }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#4B3F8F", marginBottom: 8 }}>Daily Calorie Breakdown</div>
              {[
                ["Sehri", "750–900 kcal"],
                ["Iftar (light)", "400–500 kcal"],
                ["Dinner (bulk)", "1200–1500 kcal"],
                ["Snacks + Supplements", "300–400 kcal"],
                ["Total Target", "2650–3300 kcal"],
              ].map(([meal, cals]) => (
                <div key={meal} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: "1px solid #EEE" }}>
                  <span style={{ fontSize: 12, color: "#555" }}>{meal}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#4B3F8F" }}>{cals}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
