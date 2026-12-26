"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { load, save, emptyState, dueCards, todayKey } from "../lib/store";
import Texts from "../components/dating/Texts";
import Review from "../components/Review";
import ToneTrainer from "../components/ToneTrainer";
import Tutor from "../components/Tutor";
import Toasts from "../components/game/Toasts";
import { GoalRing, LevelCard, NextGoal, Scenes, Badges } from "../components/game/Journey";
import { withBadges, dailyGoal } from "../lib/game";
import { useSync } from "../lib/useSync";
import VoicePicker from "../components/settings/VoicePicker";

const PREP = [
  ["cards", "Flashcards"],
  ["tones", "Tones"],
  ["tutor", "Tutor"],
];
const isPrep = (k) => PREP.some(([p]) => p === k);
const TABS = [
  ["texts", "Texts"],
  ["cards", "Prep"],
  ["today", "Stats"],
  ["settings", "Settings"],
];
const ROUTES = new Set([...TABS, ...PREP].map(([k]) => k));

export default function Home() {
  const [state, setState] = useState(null);
  const [tab, setTab] = useState("texts");
  const [tutorTopic, setTutorTopic] = useState(null);
  const [busy, setBusy] = useState(false); // on a date: hide everything else

  useEffect(() => {
    setState(load());
    const h = window.location.hash.slice(1);
    if (ROUTES.has(h)) setTab(h);
  }, []);

  const update = useCallback((fn) => {
    setState((s) => {
      const next = withBadges(fn(s));
      save(next);
      return next;
    });
  }, []);

  const go = (k, topic = null) => {
    setTab(k);
    setTutorTopic(topic);
    window.history.replaceState(null, "", `#${k}`);
    window.scrollTo(0, 0);
  };

  const quietRef = useRef(false);
  const replaceState = useCallback((next) => {
    quietRef.current = true;
    save(next);
    setState(next);
  }, []);
  const sync = useSync(state, replaceState);

  // Running estimate of your normal speaking pitch, used to judge tone height on short clips.
  const onVoice = useCallback((mid) => update((s) => ({ ...s, voice: [...(s.voice || []), mid].slice(-30) })), [update]);

  if (!state) return <div className="wrap muted">Loading…</div>;

  const voice = (state.voice || []).slice().sort((a, b) => a - b);
  const refMid = voice.length >= 3 ? voice[voice.length >> 1] : null;

  return (
    <>
      {!busy && (
        <nav className="nav">
          <div className="nav-in">
            <b className="brand">Mission<span> to learn Chinese</span></b>
            {TABS.map(([k, name]) => {
              const on = k === "cards" ? isPrep(tab) : tab === k;
              return <button key={k} onClick={() => go(k)} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>{name}</button>;
            })}
          </div>
        </nav>
      )}
      <main className={busy ? "" : "wrap"}>
        {tab === "texts" && <Texts state={state} update={update} refMid={refMid} onVoice={onVoice} onBusy={setBusy} />}
        {isPrep(tab) && (
          <div className="segments" role="group" aria-label="Prep">
            {PREP.map(([k, name]) => <button key={k} onClick={() => go(k)} className={tab === k ? "on" : ""} aria-pressed={tab === k}>{name}</button>)}
          </div>
        )}
        {tab === "today" && <Today state={state} go={go} />}
        {tab === "cards" && <Review state={state} update={update} onDone={() => go("tones")} />}
        {tab === "tones" && <ToneTrainer state={state} update={update} onVoice={onVoice} onDone={() => go("tutor")} />}
        {tab === "tutor" && <Tutor state={state} update={update} onVoice={onVoice} initialTopic={tutorTopic} />}
        {tab === "settings" && <Settings state={state} update={update} refMid={refMid} sync={sync} />}
      </main>
      {!busy && <Toasts state={state} update={update} quietRef={quietRef} />}
    </>
  );
}

function Today({ state, go }) {
  const { due, fresh } = dueCards(state);
  const day = state.days[todayKey()] || {};
  const cards = Object.values(state.cards);
  const known = cards.filter((c) => c.mode === "read" && c.state === "review").length;
  const mature = cards.filter((c) => c.mode === "read" && c.state === "review" && c.s >= 21).length;
  const recent = state.toneLog.slice(-50);
  const toneAcc = recent.length ? Math.round((100 * recent.reduce((s, x) => s + x.correct, 0)) / recent.reduce((s, x) => s + x.total, 0)) : null;
  const totalTurns = Object.values(state.days).reduce((s, d) => s + (d.tutorTurns || 0), 0);

  const steps = [
    { k: "cards", min: 10, title: "Flashcards", detail: `${due.length} due · ${fresh.length} new`, done: due.length + fresh.length === 0 && (day.reviews || 0) > 0 },
    { k: "tones", min: 5, title: "Tone drills", detail: `${day.toneDrills || 0} of 10 done today`, done: (day.toneDrills || 0) >= 10 },
    { k: "tutor", min: 15, title: "Conversation with Lǎoshī", detail: `${day.tutorTurns || 0} of 15 replies today`, done: (day.tutorTurns || 0) >= 15 },
  ];
  const next = steps.find((s) => !s.done);
  const goal = dailyGoal(day, { due: due.length, fresh: fresh.length });

  // last 14 days of activity
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const x = state.days[todayKey(d)] || {};
    return { label: d.toLocaleDateString(undefined, { weekday: "narrow" }), n: (x.reviews || 0) + (x.toneDrills || 0) * 3 + (x.tutorTurns || 0) * 3 };
  });
  const maxN = Math.max(10, ...days.map((d) => d.n));

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="row" style={{ gap: 20, flexWrap: "nowrap" }}>
        <GoalRing goal={goal} />
        <div>
          <h1>{next ? "Today's 30 minutes" : "Done for today. 好极了!"}</h1>
          <p className="muted" style={{ margin: 0 }}>{known} words learned · {mature} solid (3+ weeks)</p>
        </div>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        {steps.map((s, i) => (
          <button key={s.k} onClick={() => go(s.k)} className="card row" style={{ justifyContent: "space-between", flexWrap: "nowrap", textAlign: "left", padding: 18, borderColor: s === next ? "var(--red)" : "var(--line)" }}>
            <span className="row" style={{ gap: 14 }}>
              <span style={{ width: 34, height: 34, borderRadius: 17, display: "grid", placeItems: "center", background: s.done ? "var(--jade)" : s === next ? "var(--red)" : "var(--line)", color: "#fff", fontWeight: 700 }}>{s.done ? "✓" : i + 1}</span>
              <span>
                <b>{s.title}</b> <span className="muted small">· {s.min} min</span>
                <br />
                <span className="small muted">{s.detail}</span>
              </span>
            </span>
            <span aria-hidden>→</span>
          </button>
        ))}
      </div>
      {goal.bonus && (
        <button onClick={() => go("tutor")} className="card" style={{ textAlign: "left", borderColor: goal.bonus.done ? "var(--jade)" : "var(--amber)" }}>
          <b>{goal.bonus.done ? "Bonus round done. 太棒了!" : goal.bonus.title}</b>
          <span className="small muted"> · optional · {goal.bonus.n}/{goal.bonus.goal}</span>
          <div className="bar" style={{ marginTop: 6 }}><span style={{ width: `${Math.min(100, (100 * goal.bonus.n) / goal.bonus.goal)}%`, background: "var(--amber)" }} /></div>
        </button>
      )}
      <LevelCard state={state} />
      <NextGoal state={state} />
      <Scenes state={state} go={go} />
      <div className="card">
        <h2>Progress</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 16 }}>
          <Stat n={known} label="words learned" />
          <Stat n={toneAcc == null ? "–" : `${toneAcc}%`} label="tones right (last 50 drills)" />
          <Stat n={totalTurns} label="things said to Lǎoshī" />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(14, 1fr)", gap: 4, alignItems: "end", height: 90 }} aria-label="Activity, last 14 days">
          {days.map((d, i) => (
            <div key={i} style={{ display: "grid", gap: 4, justifyItems: "center", height: "100%", alignContent: "end" }}>
              <div title={`${d.n} activity`} style={{ width: "100%", height: `${Math.max(3, (d.n / maxN) * 64)}px`, background: d.n ? "var(--red)" : "var(--line)", borderRadius: 3, opacity: i === 13 ? 1 : 0.75 }} />
              <span className="small muted">{d.label}</span>
            </div>
          ))}
        </div>
      </div>
      <Badges state={state} />
    </div>
  );
}

function Stat({ n, label }) {
  return (
    <div>
      <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.1 }}>{n}</div>
      <div className="small muted">{label}</div>
    </div>
  );
}

function Settings({ state, update, refMid, sync }) {
  const [backup, setBackup] = useState("");
  const [msg, setMsg] = useState("");
  const s = state.settings;
  const set = (k, v) => update((st) => ({ ...st, settings: { ...st.settings, [k]: v } }));

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <h1>Settings</h1>
      <div className="card" style={{ display: "grid", gap: 14 }}>
        <label>New cards per day <input type="number" min="0" max="60" value={s.newPerDay} onChange={(e) => set("newPerDay", Math.max(0, Number(e.target.value) || 0))} style={{ width: 90, marginLeft: 8 }} /></label>
        <label>
          Target recall rate
          <select value={s.retention} onChange={(e) => set("retention", Number(e.target.value))} style={{ marginLeft: 8 }}>
            {[0.8, 0.85, 0.9, 0.95].map((r) => <option key={r} value={r}>{Math.round(r * 100)}%</option>)}
          </select>
          <span className="small muted"> Higher = more reviews, fewer forgotten cards.</span>
        </label>
        <label>Your level (tells the tutor how hard to speak) <input value={s.level} onChange={(e) => set("level", e.target.value)} style={{ width: "100%", marginTop: 4 }} /></label>
        <label>Passcode <span className="small muted">(turns on the tutor and syncing across your devices)</span> <input type="password" autoComplete="off" value={s.tutorPasscode || ""} onChange={(e) => set("tutorPasscode", e.target.value)} style={{ width: "100%", marginTop: 4 }} /></label>
        <label>Speech speed <input type="range" min="0.5" max="1.1" step="0.05" value={s.speechRate} onChange={(e) => set("speechRate", Number(e.target.value))} /> {s.speechRate}×</label>
        <VoicePicker rate={s.speechRate} />
        <p className="small muted" style={{ margin: 0 }}>
          Voice calibration: {refMid == null ? "not yet. After three recordings, your live pitch line is drawn around your own voice." : `learned from your last ${(state.voice || []).length} recordings.`}
        </p>
      </div>
      <div className="card" style={{ display: "grid", gap: 10 }}>
        <h2>Sync</h2>
        <p className="small muted" style={{ margin: 0 }}>
          {sync.status.phase === "off" && "Off. Enter the passcode above on each device to keep phone and laptop in step."}
          {sync.status.phase === "idle" && "Starting…"}
          {sync.status.phase === "syncing" && "Syncing…"}
          {sync.status.phase === "ok" && `On. Last synced ${new Date(sync.status.at).toLocaleTimeString()}. Practice on any device; progress from both is combined.`}
          {sync.status.phase === "error" && <span className="wrong">{sync.status.error}</span>}
        </p>
        {sync.status.phase !== "off" && <div><button onClick={sync.syncNow} disabled={sync.status.phase === "syncing"}>Sync now</button></div>}
      </div>
      <div className="card" style={{ display: "grid", gap: 10 }}>
        <h2>Backup</h2>
        <p className="small muted" style={{ margin: 0 }}>Progress is saved in this browser. Copy a backup now and then, or to move it to another browser.</p>
        <div className="row">
          <button onClick={async () => { const t = JSON.stringify(state); setBackup(t); try { await navigator.clipboard.writeText(t); setMsg("Backup copied to clipboard."); } catch { setMsg("Backup is in the box below. Copy it from there."); } }}>Copy backup</button>
          <button onClick={() => { try { const parsed = JSON.parse(backup); if (!parsed.cards) throw new Error(); update(() => ({ ...emptyState(), ...parsed })); setMsg("Backup restored."); } catch { setMsg("That doesn't look like a valid backup."); } }} disabled={!backup.trim()}>Restore from box</button>
          <button onClick={() => { if (msg === "Press again to erase everything.") { update(() => emptyState()); setMsg("Progress reset."); } else setMsg("Press again to erase everything."); }}>Reset progress</button>
        </div>
        {msg && <p className="small">{msg}</p>}
        <textarea rows={4} value={backup} onChange={(e) => setBackup(e.target.value)} placeholder="Paste a backup here to restore it" />
      </div>
    </div>
  );
}
