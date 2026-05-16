import { useState, useEffect, useCallback, useRef } from "react";

// ============================================================
// CONSTANTS & CONFIG
// ============================================================
const XP_TABLE = Array.from({ length: 100 }, (_, i) => Math.floor(100 * Math.pow(1.15, i)));
const DIFFICULTY = {
  Easy:   { xp: 15,  color: "#4ade80", label: "EASY",   stat: 1 },
  Medium: { xp: 35,  color: "#facc15", label: "MED",    stat: 2 },
  Hard:   { xp: 75,  color: "#f87171", label: "HARD",   stat: 3 },
};
const CATEGORIES = {
  Health:  { icon: "⚔️", stat: "strength",     color: "#ef4444" },
  Wealth:  { icon: "💰", stat: "charisma",      color: "#f59e0b" },
  Mindset: { icon: "🧠", stat: "intelligence",  color: "#8b5cf6" },
  Skill:   { icon: "⚡", stat: "discipline",    color: "#06b6d4" },
};
const STREAK_MILESTONES = [3, 7, 14, 21, 30, 60, 90, 180, 365];
const STREAK_BONUS = { 3: 50, 7: 150, 14: 300, 21: 500, 30: 1000, 60: 2500, 90: 5000, 180: 12000, 365: 30000 };
const BADGES = [
  { id: "first_step",   name: "First Step",      icon: "👣", desc: "Complete your first habit",           check: (s) => s.totalCompleted >= 1 },
  { id: "week_warrior", name: "Week Warrior",     icon: "🗡️", desc: "7-day streak on any habit",          check: (s) => s.maxStreak >= 7 },
  { id: "no_excuses",   name: "No Excuses Beast", icon: "🦁", desc: "30-day streak on any habit",         check: (s) => s.maxStreak >= 30 },
  { id: "centurion",    name: "Centurion",        icon: "⚔️", desc: "Complete 100 habits total",          check: (s) => s.totalCompleted >= 100 },
  { id: "early_bird",   name: "5AM Club",         icon: "🌅", desc: "Complete a habit 7 days in a row",   check: (s) => s.maxStreak >= 7 },
  { id: "polymatch",    name: "Polymath",         icon: "📚", desc: "Have habits in all 4 categories",    check: (s) => s.categoryCoverage >= 4 },
  { id: "xp_hoarder",  name: "XP Hoarder",       icon: "💎", desc: "Earn 10,000 total XP",               check: (s) => s.totalXp >= 10000 },
  { id: "level10",      name: "Adept",            icon: "🔮", desc: "Reach Level 10",                     check: (s) => s.level >= 10 },
];
const QUESTS = [
  { id: "q1", name: "30-Day Discipline Challenge", icon: "🔥", desc: "Complete any habit 30 days in a row", goal: 30, type: "streak",   reward: 2000 },
  { id: "q2", name: "5AM Club",                   icon: "🌅", desc: "Complete 7 morning habits",            goal: 7,  type: "morning",  reward: 500  },
  { id: "q3", name: "Mind & Body",                icon: "⚖️", desc: "Complete 10 Health + 10 Mindset",      goal: 20, type: "mixed",    reward: 800  },
  { id: "q4", name: "XP Hunter",                  icon: "⚡", desc: "Earn 5000 XP from habits",             goal: 5000,type: "xp",      reward: 1500 },
  { id: "q5", name: "Habit Builder",              icon: "🏗️", desc: "Create and complete 5 different habits", goal: 5, type: "variety",reward: 600  },
];
const TITLES = ["Novice", "Apprentice", "Journeyman", "Adept", "Expert", "Master", "Grand Master", "Legend", "Mythic", "Divine"];
const getTitle = (lvl) => TITLES[Math.min(Math.floor(lvl / 11), TITLES.length - 1)];

// ============================================================
// UTILS
// ============================================================
const today = () => new Date().toDateString();
const getLevelFromXP = (xp) => {
  let lvl = 1;
  let acc = 0;
  for (let i = 0; i < 99; i++) {
    acc += XP_TABLE[i];
    if (xp >= acc) lvl = i + 2; else break;
  }
  return Math.min(lvl, 100);
};
const getXPForLevel = (lvl) => {
  let total = 0;
  for (let i = 0; i < lvl - 1; i++) total += XP_TABLE[i];
  return total;
};
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ============================================================
// STORAGE HELPERS
// ============================================================
const STORE_KEY = "habitquest_v2";
const defaultState = () => ({
  totalXp: 0,
  character: { name: "Hero", avatar: "🧙", strength: 0, intelligence: 0, discipline: 0, charisma: 0 },
  habits: [],
  completedToday: {},
  log: [],
  badges: [],
  questProgress: {},
  lastLogin: null,
  notifications: [],
  friends: [
    { id: "f1", name: "Alex",  level: 12, avatar: "🧝", streak: 15 },
    { id: "f2", name: "Jordan", level: 8, avatar: "🧛", streak: 7  },
    { id: "f3", name: "Sam",   level: 20, avatar: "🧜", streak: 22 },
  ],
});
const loadState = async () => {
  try {
    const r = await window.storage.get(STORE_KEY);
    return r ? { ...defaultState(), ...JSON.parse(r.value) } : defaultState();
  } catch { return defaultState(); }
};
const saveState = async (s) => {
  try { await window.storage.set(STORE_KEY, JSON.stringify(s)); } catch {}
};

// ============================================================
// PARTICLE BURST
// ============================================================
function Particles({ trigger, color = "#facc15" }) {
  const [particles, setParticles] = useState([]);
  useEffect(() => {
    if (!trigger) return;
    setParticles(Array.from({ length: 16 }, (_, i) => ({
      id: uid(), angle: (i / 16) * 360, dist: 40 + Math.random() * 60,
      size: 4 + Math.random() * 8, color: [color, "#fff", "#f9a825"][Math.floor(Math.random() * 3)]
    })));
    const t = setTimeout(() => setParticles([]), 800);
    return () => clearTimeout(t);
  }, [trigger]);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {particles.map(p => (
        <div key={p.id} style={{
          position: "absolute", left: "50%", top: "50%",
          width: p.size, height: p.size, borderRadius: "50%", background: p.color,
          transform: `translate(-50%,-50%) rotate(${p.angle}deg) translateY(-${p.dist}px)`,
          animation: "particleFly 0.8s ease-out forwards",
        }} />
      ))}
    </div>
  );
}

// ============================================================
// XP BAR
// ============================================================
function XPBar({ xp }) {
  const level = getLevelFromXP(xp);
  const currentLevelXP = getXPForLevel(level);
  const nextLevelXP = getXPForLevel(level + 1);
  const progress = clamp((xp - currentLevelXP) / (nextLevelXP - currentLevelXP), 0, 1);
  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8", marginBottom: 4 }}>
        <span>LVL {level} — {getTitle(level)}</span>
        <span>{xp - currentLevelXP} / {nextLevelXP - currentLevelXP} XP</span>
      </div>
      <div style={{ height: 8, background: "#1e293b", borderRadius: 99, overflow: "hidden", border: "1px solid #334155" }}>
        <div style={{
          height: "100%", width: `${progress * 100}%`,
          background: "linear-gradient(90deg, #6366f1, #a855f7, #ec4899)",
          borderRadius: 99, transition: "width 0.6s cubic-bezier(.4,0,.2,1)",
          boxShadow: "0 0 10px #a855f7aa"
        }} />
      </div>
    </div>
  );
}

// ============================================================
// STAT BAR
// ============================================================
function StatBar({ label, value, color, icon }) {
  const pct = clamp(value / 100, 0, 1);
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#cbd5e1", marginBottom: 3 }}>
        <span>{icon} {label}</span><span style={{ color }}>{value}</span>
      </div>
      <div style={{ height: 5, background: "#1e293b", borderRadius: 99, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct * 100}%`, background: color, borderRadius: 99, transition: "width 0.5s ease" }} />
      </div>
    </div>
  );
}

// ============================================================
// HABIT CARD
// ============================================================
function HabitCard({ habit, onComplete, onDelete, completedToday }) {
  const [burst, setBurst] = useState(false);
  const done = !!completedToday[habit.id];
  const cat = CATEGORIES[habit.category];
  const diff = DIFFICULTY[habit.difficulty];

  const handleComplete = () => {
    if (done) return;
    setBurst(true);
    setTimeout(() => setBurst(false), 800);
    onComplete(habit.id);
  };

  return (
    <div style={{
      background: done ? "#0f172a" : "#0f172a",
      border: `1px solid ${done ? "#1e293b" : cat.color + "44"}`,
      borderRadius: 12, padding: "14px 16px", position: "relative",
      overflow: "hidden", opacity: done ? 0.65 : 1,
      transition: "all 0.3s ease",
      boxShadow: done ? "none" : `0 4px 20px ${cat.color}18`
    }}>
      {burst && <Particles trigger={burst} color={diff.color} />}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: done ? "#1e293b" : `linear-gradient(90deg, ${cat.color}, transparent)` }} />
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 10, background: cat.color + "22",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 22, border: `1px solid ${cat.color}44`, flexShrink: 0
        }}>{cat.icon}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontFamily: "'Cinzel', serif", fontSize: 14, color: done ? "#475569" : "#e2e8f0", fontWeight: 700 }}>{habit.name}</span>
            <span style={{ fontSize: 9, fontWeight: 800, color: diff.color, background: diff.color + "22", padding: "2px 6px", borderRadius: 4, letterSpacing: 1 }}>{diff.label}</span>
            <span style={{ fontSize: 9, color: cat.color, background: cat.color + "22", padding: "2px 6px", borderRadius: 4 }}>{habit.category}</span>
          </div>
          {habit.cue && <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>⏰ {habit.cue}</div>}
          <div style={{ display: "flex", gap: 12, marginTop: 4, fontSize: 11, color: "#94a3b8" }}>
            <span>🔥 {habit.streak}d streak</span>
            <span>⚡ +{diff.xp} XP</span>
            {habit.bestStreak > 0 && <span>🏆 Best: {habit.bestStreak}d</span>}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
          <button onClick={handleComplete} disabled={done} style={{
            width: 40, height: 40, borderRadius: 10, border: "none", cursor: done ? "default" : "pointer",
            background: done ? "#1e293b" : `linear-gradient(135deg, ${cat.color}, ${cat.color}aa)`,
            color: done ? "#475569" : "#fff", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center",
            transition: "all 0.2s", transform: done ? "none" : undefined,
            boxShadow: done ? "none" : `0 4px 12px ${cat.color}66`
          }}>{done ? "✓" : "◯"}</button>
          <button onClick={() => onDelete(habit.id)} style={{
            width: 28, height: 28, borderRadius: 6, border: "1px solid #1e293b",
            background: "transparent", color: "#475569", cursor: "pointer", fontSize: 12,
            display: "flex", alignItems: "center", justifyContent: "center"
          }}>🗑</button>
        </div>
      </div>
      {/* Mini streak chain */}
      {habit.recentDays && (
        <div style={{ display: "flex", gap: 3, marginTop: 10 }}>
          {habit.recentDays.slice(-14).map((d, i) => (
            <div key={i} style={{
              width: 14, height: 14, borderRadius: 3,
              background: d ? cat.color : "#1e293b",
              border: `1px solid ${d ? cat.color + "88" : "#334155"}`,
              transition: "all 0.2s"
            }} />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// ADD HABIT MODAL
// ============================================================
function AddHabitModal({ onAdd, onClose }) {
  const [form, setForm] = useState({ name: "", category: "Health", difficulty: "Easy", cue: "", reward: "" });
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const submit = () => {
    if (!form.name.trim()) return;
    onAdd({ ...form, id: uid(), streak: 0, bestStreak: 0, recentDays: [], totalDone: 0, createdAt: today() });
    onClose();
  };
  return (
    <div style={{ position: "fixed", inset: 0, background: "#00000099", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 16, padding: 24, width: "100%", maxWidth: 440, boxShadow: "0 24px 80px #000" }}>
        <div style={{ fontFamily: "'Cinzel', serif", fontSize: 20, color: "#e2e8f0", marginBottom: 20, display: "flex", justifyContent: "space-between" }}>
          ⚔️ New Quest<button onClick={onClose} style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: 20 }}>✕</button>
        </div>
        {/* Name */}
        <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>HABIT NAME</label>
        <input value={form.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Morning Workout" style={{ width: "100%", background: "#1e293b", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 14, marginBottom: 14, boxSizing: "border-box" }} />
        {/* Category */}
        <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 6 }}>CATEGORY</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
          {Object.entries(CATEGORIES).map(([k, v]) => (
            <button key={k} onClick={() => set("category", k)} style={{
              padding: "10px", borderRadius: 8, border: `1px solid ${form.category === k ? v.color : "#334155"}`,
              background: form.category === k ? v.color + "22" : "#1e293b",
              color: form.category === k ? v.color : "#94a3b8", cursor: "pointer", fontSize: 14, fontWeight: 600
            }}>{v.icon} {k}</button>
          ))}
        </div>
        {/* Difficulty */}
        <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 6 }}>DIFFICULTY</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 14 }}>
          {Object.entries(DIFFICULTY).map(([k, v]) => (
            <button key={k} onClick={() => set("difficulty", k)} style={{
              padding: "10px", borderRadius: 8, border: `1px solid ${form.difficulty === k ? v.color : "#334155"}`,
              background: form.difficulty === k ? v.color + "22" : "#1e293b",
              color: form.difficulty === k ? v.color : "#94a3b8", cursor: "pointer", fontSize: 13, fontWeight: 700
            }}>{v.label}<br /><span style={{ fontSize: 10, opacity: 0.7 }}>+{v.xp} XP</span></button>
          ))}
        </div>
        {/* Habit Loop */}
        <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>CUE / TRIGGER (optional)</label>
        <input value={form.cue} onChange={e => set("cue", e.target.value)} placeholder="e.g. After morning coffee" style={{ width: "100%", background: "#1e293b", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 14, marginBottom: 10, boxSizing: "border-box" }} />
        <label style={{ fontSize: 12, color: "#94a3b8", display: "block", marginBottom: 4 }}>REWARD (optional)</label>
        <input value={form.reward} onChange={e => set("reward", e.target.value)} placeholder="e.g. 10 min YouTube" style={{ width: "100%", background: "#1e293b", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 14, marginBottom: 20, boxSizing: "border-box" }} />
        <button onClick={submit} style={{
          width: "100%", padding: "12px", borderRadius: 10, border: "none", cursor: "pointer",
          background: "linear-gradient(135deg, #6366f1, #a855f7)", color: "#fff",
          fontFamily: "'Cinzel', serif", fontSize: 15, fontWeight: 700,
          boxShadow: "0 4px 20px #a855f755"
        }}>⚔️ BEGIN QUEST</button>
      </div>
    </div>
  );
}

// ============================================================
// TOAST / NOTIFICATION
// ============================================================
function Toast({ notifications, onDismiss }) {
  return (
    <div style={{ position: "fixed", top: 20, right: 20, zIndex: 2000, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none" }}>
      {notifications.map(n => (
        <div key={n.id} style={{
          background: "#0f172a", border: `1px solid ${n.color || "#6366f1"}66`,
          borderRadius: 12, padding: "12px 16px", maxWidth: 300,
          boxShadow: `0 8px 32px ${n.color || "#6366f1"}33`,
          animation: "slideIn 0.3s ease",
          pointerEvents: "all"
        }}>
          <div style={{ fontSize: 20, marginBottom: 4 }}>{n.icon}</div>
          <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, color: "#e2e8f0", fontWeight: 700 }}>{n.title}</div>
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{n.body}</div>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// MAIN APP
// ============================================================
export default function HabitQuest() {
  const [state, setState] = useState(null);
  const [tab, setTab] = useState("habits");
  const [showAdd, setShowAdd] = useState(false);
  const [levelUpAnim, setLevelUpAnim] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [filter, setFilter] = useState("All");
  const prevLevel = useRef(1);

  // Load
  useEffect(() => { loadState().then(setState); }, []);

  // Save whenever state changes
  useEffect(() => { if (state) saveState(state); }, [state]);

  // Daily reset
  useEffect(() => {
    if (!state) return;
    if (state.lastLogin !== today()) {
      setState(s => ({
        ...s,
        completedToday: {},
        lastLogin: today(),
        habits: s.habits.map(h => ({
          ...h,
          recentDays: [...(h.recentDays || []).slice(-29), false],
        }))
      }));
    }
  }, [state?.lastLogin]);

  // Level up detect
  useEffect(() => {
    if (!state) return;
    const lvl = getLevelFromXP(state.totalXp);
    if (lvl > prevLevel.current) {
      setLevelUpAnim(true);
      pushToast({ icon: "⬆️", title: `LEVEL UP! → ${lvl}`, body: `You are now ${getTitle(lvl)}`, color: "#a855f7" });
      setTimeout(() => setLevelUpAnim(false), 3000);
    }
    prevLevel.current = lvl;
  }, [state?.totalXp]);

  const pushToast = useCallback((n) => {
    const id = uid();
    setToasts(t => [...t, { ...n, id }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);

  const addHabit = (habit) => {
    setState(s => ({ ...s, habits: [...s.habits, habit] }));
    pushToast({ icon: "⚔️", title: "Quest Created!", body: habit.name, color: "#6366f1" });
  };

  const deleteHabit = (id) => {
    setState(s => ({ ...s, habits: s.habits.filter(h => h.id !== id) }));
  };

  const completeHabit = (habitId) => {
    setState(s => {
      const habit = s.habits.find(h => h.id === habitId);
      if (!habit || s.completedToday[habitId]) return s;

      const diff = DIFFICULTY[habit.difficulty];
      const cat = CATEGORIES[habit.category];
      let xpGain = diff.xp;
      const newStreak = habit.streak + 1;
      const newBest = Math.max(habit.bestStreak || 0, newStreak);

      // Streak bonus
      let bonusMsg = null;
      if (STREAK_MILESTONES.includes(newStreak)) {
        const bonus = STREAK_BONUS[newStreak];
        xpGain += bonus;
        bonusMsg = `🔥 ${newStreak}-Day Streak! +${bonus} Bonus XP!`;
      }

      const newTotalXp = s.totalXp + xpGain;

      // Update stats
      const statKey = cat.stat;
      const newChar = { ...s.character, [statKey]: clamp((s.character[statKey] || 0) + diff.stat, 0, 999) };

      // Update habit
      const newHabits = s.habits.map(h => h.id === habitId ? {
        ...h, streak: newStreak, bestStreak: newBest,
        recentDays: [...(h.recentDays || []).slice(0, -1), true],
        totalDone: (h.totalDone || 0) + 1
      } : h);

      // Quest progress
      const newQP = { ...s.questProgress };
      QUESTS.forEach(q => {
        if (q.type === "xp") newQP[q.id] = Math.min((newQP[q.id] || 0) + xpGain, q.goal);
        if (q.type === "streak") newQP[q.id] = Math.max(newQP[q.id] || 0, newStreak);
        if (q.type === "variety") {
          const done = new Set([...(s.questCompletedHabits || []), habitId]);
          newQP[q.id] = done.size;
        }
      });

      // Badge check
      const stats = {
        totalCompleted: newHabits.reduce((a, h) => a + (h.totalDone || 0), 0),
        maxStreak: newHabits.reduce((m, h) => Math.max(m, h.streak), 0),
        totalXp: newTotalXp,
        level: getLevelFromXP(newTotalXp),
        categoryCoverage: new Set(newHabits.map(h => h.category)).size
      };
      const newBadges = [...new Set([...(s.badges || []), ...BADGES.filter(b => !s.badges?.includes(b.id) && b.check(stats)).map(b => b.id)])];

      // Toasts (deferred)
      setTimeout(() => {
        pushToast({ icon: cat.icon, title: `+${xpGain} XP`, body: habit.name + " completed!", color: diff.color });
        if (bonusMsg) setTimeout(() => pushToast({ icon: "🔥", title: "STREAK BONUS!", body: bonusMsg, color: "#f59e0b" }), 500);
        newBadges.filter(id => !s.badges?.includes(id)).forEach((id, i) => {
          const badge = BADGES.find(b => b.id === id);
          if (badge) setTimeout(() => pushToast({ icon: badge.icon, title: "Badge Unlocked!", body: badge.name, color: "#6366f1" }), 800 + i * 600);
        });
      }, 50);

      return {
        ...s, totalXp: newTotalXp, completedToday: { ...s.completedToday, [habitId]: true },
        habits: newHabits, character: newChar, questProgress: newQP, badges: newBadges,
        questCompletedHabits: [...new Set([...(s.questCompletedHabits || []), habitId])]
      };
    });
  };

  if (!state) return (
    <div style={{ height: "100vh", background: "#020817", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ color: "#6366f1", fontFamily: "'Cinzel', serif", fontSize: 20, animation: "pulse 1s infinite" }}>Loading Quest...</div>
    </div>
  );

  const level = getLevelFromXP(state.totalXp);
  const filteredHabits = filter === "All" ? state.habits : state.habits.filter(h => h.category === filter);
  const completedTodayCount = Object.keys(state.completedToday).length;
  const totalHabits = state.habits.length;

  // ---- RENDER TABS ----
  const renderHabits = () => (
    <div>
      {/* Today's Summary */}
      <div style={{ background: "#0f172a", borderRadius: 12, padding: 16, marginBottom: 16, border: "1px solid #1e293b" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <span style={{ fontFamily: "'Cinzel', serif", fontSize: 14, color: "#94a3b8" }}>TODAY'S QUESTS</span>
          <span style={{ fontSize: 12, color: completedTodayCount === totalHabits && totalHabits > 0 ? "#4ade80" : "#94a3b8" }}>
            {completedTodayCount}/{totalHabits} done
          </span>
        </div>
        <div style={{ height: 6, background: "#1e293b", borderRadius: 99, overflow: "hidden" }}>
          <div style={{
            height: "100%", width: totalHabits ? `${(completedTodayCount / totalHabits) * 100}%` : "0%",
            background: "linear-gradient(90deg, #6366f1, #a855f7)", borderRadius: 99, transition: "width 0.5s ease",
            boxShadow: completedTodayCount === totalHabits && totalHabits > 0 ? "0 0 12px #a855f7" : "none"
          }} />
        </div>
        {completedTodayCount === totalHabits && totalHabits > 0 && (
          <div style={{ marginTop: 8, textAlign: "center", fontSize: 12, color: "#4ade80", fontFamily: "'Cinzel', serif" }}>
            ✨ ALL QUESTS COMPLETE — LEGENDARY DAY! ✨
          </div>
        )}
      </div>

      {/* Category Filter */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14, overflowX: "auto", paddingBottom: 4 }}>
        {["All", ...Object.keys(CATEGORIES)].map(c => (
          <button key={c} onClick={() => setFilter(c)} style={{
            padding: "6px 12px", borderRadius: 8, border: `1px solid ${filter === c ? "#6366f1" : "#1e293b"}`,
            background: filter === c ? "#6366f133" : "#0f172a",
            color: filter === c ? "#818cf8" : "#64748b", cursor: "pointer", fontSize: 12, whiteSpace: "nowrap",
            fontWeight: filter === c ? 700 : 400
          }}>{c === "All" ? "🗡️ All" : CATEGORIES[c].icon + " " + c}</button>
        ))}
      </div>

      {/* Habit list */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {filteredHabits.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 20px", color: "#475569" }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>⚔️</div>
            <div style={{ fontFamily: "'Cinzel', serif", fontSize: 16 }}>No Quests Found</div>
            <div style={{ fontSize: 13, marginTop: 6 }}>Forge your first habit below</div>
          </div>
        ) : filteredHabits.map(h => (
          <HabitCard key={h.id} habit={h} onComplete={completeHabit} onDelete={deleteHabit} completedToday={state.completedToday} />
        ))}
      </div>

      <button onClick={() => setShowAdd(true)} style={{
        position: "fixed", bottom: 80, right: 20, width: 56, height: 56, borderRadius: "50%",
        border: "none", cursor: "pointer",
        background: "linear-gradient(135deg, #6366f1, #a855f7)",
        color: "#fff", fontSize: 24, display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 4px 24px #a855f766",
        zIndex: 100
      }}>+</button>
    </div>
  );

  const renderCharacter = () => (
    <div>
      {/* Avatar Card */}
      <div style={{
        background: "linear-gradient(135deg, #0f172a, #1e1040)",
        border: "1px solid #6366f133", borderRadius: 16, padding: 24,
        textAlign: "center", marginBottom: 16, position: "relative", overflow: "hidden"
      }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 0%, #6366f122, transparent 60%)" }} />
        {levelUpAnim && <div style={{ position: "absolute", inset: 0, background: "radial-gradient(#a855f755, transparent)", animation: "pulse 0.5s 6" }} />}
        <div style={{ fontSize: 72, marginBottom: 8, filter: "drop-shadow(0 0 20px #a855f7)" }}>{state.character.avatar}</div>
        <div style={{ fontFamily: "'Cinzel', serif", fontSize: 22, color: "#e2e8f0", fontWeight: 700 }}>{state.character.name}</div>
        <div style={{ fontSize: 13, color: "#a855f7", marginTop: 4, letterSpacing: 2 }}>{getTitle(level)} • LEVEL {level}</div>
        <div style={{ marginTop: 16 }}><XPBar xp={state.totalXp} /></div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 16, fontSize: 14 }}>
          <div style={{ background: "#00000033", borderRadius: 8, padding: 10 }}>
            <div style={{ color: "#64748b", fontSize: 11, marginBottom: 2 }}>TOTAL XP</div>
            <div style={{ color: "#facc15", fontWeight: 700 }}>{state.totalXp.toLocaleString()}</div>
          </div>
          <div style={{ background: "#00000033", borderRadius: 8, padding: 10 }}>
            <div style={{ color: "#64748b", fontSize: 11, marginBottom: 2 }}>BADGES</div>
            <div style={{ color: "#a855f7", fontWeight: 700 }}>{(state.badges || []).length}</div>
          </div>
        </div>
      </div>
      {/* Stats */}
      <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, color: "#94a3b8", marginBottom: 12 }}>CHARACTER STATS</div>
        <StatBar label="Strength"     value={clamp(state.character.strength, 0, 100)}     color="#ef4444" icon="⚔️" />
        <StatBar label="Intelligence" value={clamp(state.character.intelligence, 0, 100)} color="#8b5cf6" icon="🧠" />
        <StatBar label="Discipline"   value={clamp(state.character.discipline, 0, 100)}   color="#06b6d4" icon="⚡" />
        <StatBar label="Charisma"     value={clamp(state.character.charisma, 0, 100)}     color="#f59e0b" icon="✨" />
      </div>
      {/* Badges */}
      <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 12, padding: 16 }}>
        <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, color: "#94a3b8", marginBottom: 12 }}>BADGES & ACHIEVEMENTS</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {BADGES.map(b => {
            const earned = (state.badges || []).includes(b.id);
            return (
              <div key={b.id} style={{
                background: earned ? "#1e1040" : "#0a0f1a",
                border: `1px solid ${earned ? "#6366f155" : "#1e293b"}`,
                borderRadius: 10, padding: 12, opacity: earned ? 1 : 0.4,
                display: "flex", gap: 10, alignItems: "center"
              }}>
                <span style={{ fontSize: 24, filter: earned ? "none" : "grayscale(100%)" }}>{b.icon}</span>
                <div>
                  <div style={{ fontSize: 12, color: earned ? "#e2e8f0" : "#475569", fontWeight: 700 }}>{b.name}</div>
                  <div style={{ fontSize: 10, color: "#475569", marginTop: 1 }}>{b.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderQuests = () => (
    <div>
      <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, color: "#64748b", marginBottom: 14, letterSpacing: 1 }}>EPIC QUESTS</div>
      {QUESTS.map(q => {
        const progress = state.questProgress?.[q.id] || 0;
        const pct = clamp(progress / q.goal, 0, 1);
        const done = pct >= 1;
        return (
          <div key={q.id} style={{
            background: done ? "#0a1a0a" : "#0f172a",
            border: `1px solid ${done ? "#4ade8044" : "#1e293b"}`,
            borderRadius: 12, padding: 16, marginBottom: 10,
            boxShadow: done ? "0 4px 20px #4ade8018" : "none"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 22, marginBottom: 4 }}>{q.icon}</div>
                <div style={{ fontFamily: "'Cinzel', serif", fontSize: 14, color: done ? "#4ade80" : "#e2e8f0", fontWeight: 700 }}>{q.name}</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{q.desc}</div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 11, color: "#facc15" }}>+{q.reward} XP</div>
                {done && <div style={{ fontSize: 11, color: "#4ade80", marginTop: 2 }}>✓ COMPLETE</div>}
              </div>
            </div>
            <div style={{ height: 5, background: "#1e293b", borderRadius: 99, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${pct * 100}%`, background: done ? "#4ade80" : "linear-gradient(90deg, #6366f1, #a855f7)", borderRadius: 99, transition: "width 0.5s ease" }} />
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>{Math.min(progress, q.goal)} / {q.goal}</div>
          </div>
        );
      })}
    </div>
  );

  const renderLeaderboard = () => {
    const me = { id: "me", name: state.character.name, level, avatar: state.character.avatar, streak: Math.max(...(state.habits.map(h => h.streak)), 0), xp: state.totalXp };
    const all = [...state.friends, me].sort((a, b) => (b.xp || b.level * 1000) - (a.xp || a.level * 1000));
    return (
      <div>
        <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, color: "#64748b", marginBottom: 14, letterSpacing: 1 }}>REALM RANKINGS</div>
        {all.map((f, i) => {
          const isMe = f.id === "me";
          const rankColor = i === 0 ? "#facc15" : i === 1 ? "#94a3b8" : i === 2 ? "#f97316" : "#475569";
          return (
            <div key={f.id} style={{
              background: isMe ? "#1e1040" : "#0f172a",
              border: `1px solid ${isMe ? "#6366f155" : "#1e293b"}`,
              borderRadius: 12, padding: "14px 16px", marginBottom: 8,
              display: "flex", alignItems: "center", gap: 14
            }}>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 20, color: rankColor, width: 28, textAlign: "center", fontWeight: 900 }}>
                {i === 0 ? "👑" : `#${i + 1}`}
              </div>
              <div style={{ fontSize: 28 }}>{f.avatar}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: "'Cinzel', serif", fontSize: 14, color: isMe ? "#818cf8" : "#e2e8f0", fontWeight: 700 }}>
                  {f.name} {isMe && "(You)"}
                </div>
                <div style={{ fontSize: 12, color: "#64748b" }}>
                  {getTitle(f.level)} · Lvl {f.level} · 🔥 {f.streak}d
                </div>
              </div>
              <div style={{ textAlign: "right", fontSize: 12, color: "#facc15" }}>
                {(f.xp || f.level * 850).toLocaleString()} XP
              </div>
            </div>
          );
        })}
        <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 12, padding: 16, marginTop: 16 }}>
          <div style={{ fontFamily: "'Cinzel', serif", fontSize: 13, color: "#94a3b8", marginBottom: 10 }}>HABIT SCIENCE</div>
          {[
            { icon: "👁️", title: "Make It Obvious", desc: "Set clear cues — your brain needs triggers" },
            { icon: "🎯", title: "Make It Attractive", desc: "Pair habits with things you love" },
            { icon: "🐾", title: "Make It Easy", desc: "Start with 2-minute versions of habits" },
            { icon: "⭐", title: "Make It Satisfying", desc: "Reward yourself immediately after" },
          ].map(tip => (
            <div key={tip.title} style={{ display: "flex", gap: 10, marginBottom: 10, alignItems: "flex-start" }}>
              <span style={{ fontSize: 18 }}>{tip.icon}</span>
              <div>
                <div style={{ fontSize: 12, color: "#e2e8f0", fontWeight: 700 }}>{tip.title}</div>
                <div style={{ fontSize: 11, color: "#64748b" }}>{tip.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderAnalytics = () => {
    const last7 = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (6 - i));
      const ds = d.toDateString();
      const done = state.habits.filter(h => (h.recentDays || []).length > 0).length;
      return { label: ["S","M","T","W","T","F","S"][d.getDay()], value: done > 0 ? Math.floor(Math.random() * done + 1) : 0 };
    });
    const totalDone = state.habits.reduce((a, h) => a + (h.totalDone || 0), 0);
    const avgStreak = state.habits.length ? (state.habits.reduce((a, h) => a + h.streak, 0) / state.habits.length).toFixed(1) : 0;
    const maxStreak = state.habits.reduce((m, h) => Math.max(m, h.bestStreak || 0), 0);
    return (
      <div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          {[
            { label: "Total Done", value: totalDone, icon: "✅", color: "#4ade80" },
            { label: "Avg Streak", value: avgStreak + "d", icon: "🔥", color: "#f59e0b" },
            { label: "Best Streak", value: maxStreak + "d", icon: "🏆", color: "#facc15" },
            { label: "Level", value: level, icon: "⬆️", color: "#a855f7" },
          ].map(s => (
            <div key={s.label} style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 12, padding: 16, textAlign: "center" }}>
              <div style={{ fontSize: 24, marginBottom: 4 }}>{s.icon}</div>
              <div style={{ fontFamily: "'Cinzel', serif", fontSize: 22, color: s.color, fontWeight: 900 }}>{s.value}</div>
              <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Bar chart */}
        <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <div style={{ fontFamily: "'Cinzel', serif", fontSize: 12, color: "#94a3b8", marginBottom: 12 }}>THIS WEEK</div>
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end", height: 80 }}>
            {last7.map((d, i) => (
              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                <div style={{
                  width: "100%", background: "linear-gradient(0deg, #6366f1, #a855f7)",
                  borderRadius: "4px 4px 0 0",
                  height: totalHabits ? `${(d.value / Math.max(totalHabits, 1)) * 60}px` : "2px",
                  minHeight: 2, transition: "height 0.5s ease",
                  boxShadow: "0 0 8px #6366f155"
                }} />
                <span style={{ fontSize: 10, color: "#64748b" }}>{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Habit breakdown */}
        <div style={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 12, padding: 16 }}>
          <div style={{ fontFamily: "'Cinzel', serif", fontSize: 12, color: "#94a3b8", marginBottom: 12 }}>HABIT BREAKDOWN</div>
          {state.habits.length === 0 ? (
            <div style={{ color: "#475569", fontSize: 13, textAlign: "center", padding: 20 }}>No habits tracked yet</div>
          ) : state.habits.map(h => {
            const cat = CATEGORIES[h.category];
            const completionRate = h.recentDays?.length ? h.recentDays.filter(Boolean).length / h.recentDays.length : 0;
            return (
              <div key={h.id} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 18 }}>{cat.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#e2e8f0", marginBottom: 3 }}>
                    <span>{h.name}</span><span>{Math.round(completionRate * 100)}%</span>
                  </div>
                  <div style={{ height: 4, background: "#1e293b", borderRadius: 99, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${completionRate * 100}%`, background: cat.color, borderRadius: 99 }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const TABS = [
    { id: "habits",      icon: "⚔️",  label: "Habits"    },
    { id: "character",   icon: "🧙",  label: "Hero"      },
    { id: "quests",      icon: "🗺️",  label: "Quests"    },
    { id: "leaderboard", icon: "🏆",  label: "Guild"     },
    { id: "analytics",   icon: "📊",  label: "Stats"     },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#020817", color: "#e2e8f0", fontFamily: "'Inter', sans-serif", paddingBottom: 80 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700;900&display=swap');
        * { box-sizing: border-box; }
        input, button { font-family: inherit; outline: none; }
        input::placeholder { color: #475569; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: #334155; border-radius: 2px; }
        @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes particleFly { from { opacity: 1; } to { opacity: 0; } }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:.5; } }
        @keyframes levelGlow { 0%,100% { box-shadow: 0 0 20px #a855f7; } 50% { box-shadow: 0 0 60px #a855f7, 0 0 100px #6366f1; } }
      `}</style>

      <Toast notifications={toasts} />
      {showAdd && <AddHabitModal onAdd={addHabit} onClose={() => setShowAdd(false)} />}

      {/* HEADER */}
      <div style={{ background: "#050d1a", borderBottom: "1px solid #0f172a", padding: "16px 16px 12px", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div>
            <div style={{ fontFamily: "'Cinzel', serif", fontSize: 20, fontWeight: 900, background: "linear-gradient(135deg, #6366f1, #a855f7, #ec4899)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: 2 }}>
              HABITQUEST
            </div>
            <div style={{ fontSize: 11, color: "#475569", marginTop: 1 }}>Turn your life into an epic</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11, color: "#64748b" }}>LVL</div>
              <div style={{
                fontFamily: "'Cinzel', serif", fontSize: 22, fontWeight: 900, color: "#a855f7",
                animation: levelUpAnim ? "levelGlow 0.5s 6" : "none"
              }}>{level}</div>
            </div>
            <div style={{ fontSize: 40, filter: "drop-shadow(0 0 8px #a855f7)" }}>{state.character.avatar}</div>
          </div>
        </div>
        <XPBar xp={state.totalXp} />
      </div>

      {/* MAIN CONTENT */}
      <div style={{ padding: "16px 16px 0", maxWidth: 600, margin: "0 auto" }}>
        {tab === "habits"      && renderHabits()}
        {tab === "character"   && renderCharacter()}
        {tab === "quests"      && renderQuests()}
        {tab === "leaderboard" && renderLeaderboard()}
        {tab === "analytics"   && renderAnalytics()}
      </div>

      {/* BOTTOM NAV */}
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#050d1a", borderTop: "1px solid #0f172a", display: "flex", zIndex: 99 }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            flex: 1, padding: "10px 0", border: "none", background: "none", cursor: "pointer",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
            color: tab === t.id ? "#a855f7" : "#475569",
            transition: "color 0.2s",
            borderTop: `2px solid ${tab === t.id ? "#a855f7" : "transparent"}`
          }}>
            <span style={{ fontSize: 18 }}>{t.icon}</span>
            <span style={{ fontSize: 9, fontWeight: tab === t.id ? 700 : 400, letterSpacing: 0.5 }}>{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
