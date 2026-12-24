"use client";
import { BADGES, dayKey, gameStats, nextGoal, sceneProgress, streakInfo, levelFor, FREE_TALK, MAX_FREEZES } from "../../lib/game";
import { TOPICS } from "../Tutor";

export function GoalRing({ goal, size = 120 }) {
  const r = size / 2 - 9;
  const c = 2 * Math.PI * r;
  const color = goal.complete ? "var(--jade)" : "var(--red)";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Today's goal ${goal.pct}% done`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="12" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - goal.pct / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .6s ease" }} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" style={{ fontSize: 26, fontWeight: 700, fill: "var(--ink)" }}>
        {goal.complete ? "✓" : `${goal.pct}%`}
      </text>
    </svg>
  );
}

export function LevelCard({ state }) {
  const lvl = levelFor(state.game.xp);
  const st = streakInfo(state.days);
  const todayXp = state.days[dayKey()]?.xp || 0;
  return (
    <div className="card" style={{ display: "grid", gap: 12 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <div className="small muted">Level {lvl.level}</div>
          <b style={{ fontSize: 22 }}><span className="zh">{lvl.zh}</span> · {lvl.title}</b>
        </div>
        <div className="small muted" style={{ textAlign: "right" }}>+{todayXp} XP today<br />Tutor speaks at {state.settings.level}</div>
      </div>
      <div>
        <div className="bar"><span style={{ width: `${lvl.pct}%`, background: "var(--amber)" }} /></div>
        <div className="small muted" style={{ marginTop: 4 }}>{lvl.into} / {lvl.need} XP to level {lvl.level + 1}. Right tones and natural sentences earn the most.</div>
      </div>
      <div className="row small" style={{ gap: 18 }}>
        <span>{st.doneToday ? "🔥" : "🕯️"} <b>{st.current}</b>-day streak{st.doneToday ? "" : " · practice today to keep it lit"}</span>
        <span title="Earned every 7 days you practice. A freeze covers a missed day automatically.">
          {"❄️".repeat(st.freezes)}{"·".repeat(MAX_FREEZES - st.freezes)} {st.freezes} freeze{st.freezes === 1 ? "" : "s"} saved
        </span>
        <span className="muted">{st.total} day{st.total === 1 ? "" : "s"} practiced in total</span>
      </div>
    </div>
  );
}

export function NextGoal({ state }) {
  const stats = gameStats(state);
  const g = nextGoal(state.game.badges, stats);
  if (!g) return null;
  return (
    <div className="card row" style={{ flexWrap: "nowrap", gap: 14 }}>
      <span className="seal off">{g.icon}</span>
      <div style={{ flex: 1 }}>
        <div className="small muted">Next milestone</div>
        <b>{g.title}</b> <span className="small muted">· {g.desc}</span>
        <div className="bar" style={{ marginTop: 6 }}><span style={{ width: `${Math.round(100 * g.ratio)}%`, background: "var(--red)" }} /></div>
        <div className="small muted" style={{ marginTop: 2 }}>{g.cur} / {g.goal}</div>
      </div>
    </div>
  );
}

export function Scenes({ state, go }) {
  const scenes = TOPICS.filter((t) => t !== FREE_TALK);
  const done = scenes.filter((t) => sceneProgress(state.game.sceneTurns, t).done).length;
  return (
    <div className="card">
      <h2>Road to China <span className="small muted" style={{ fontWeight: 400 }}>· {done} / {scenes.length} scenes ready</span></h2>
      <p className="small muted" style={{ marginTop: -6 }}>Each scene is a real situation from your trip. Master one with 10 good replies in the tutor (at most one correction each).</p>
      <div style={{ display: "grid", gap: 10 }}>
        {scenes.map((t) => {
          const p = sceneProgress(state.game.sceneTurns, t);
          return (
            <button key={t} onClick={() => go("tutor", t)} style={{ textAlign: "left", display: "grid", gap: 4, background: "var(--bg)" }}>
              <span className="row" style={{ justifyContent: "space-between" }}>
                <span>{p.done ? "✅" : "🗺️"} {t}</span>
                <span className="small muted">{p.done ? "ready" : `${p.n}/${p.goal}`}</span>
              </span>
              <span className="bar" style={{ height: 6 }}><span style={{ width: `${p.pct}%`, background: p.done ? "var(--jade)" : "var(--red)" }} /></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Badges({ state }) {
  const stats = gameStats(state);
  const owned = state.game.badges;
  const shown = BADGES.filter((b) => !b.hidden || owned[b.id]);
  const secret = BADGES.filter((b) => b.hidden && !owned[b.id]).length;
  return (
    <div className="card">
      <h2>Seals <span className="small muted" style={{ fontWeight: 400 }}>· {Object.keys(owned).length} earned</span></h2>
      <div className="grid-badges">
        {shown.map((b) => {
          const on = !!owned[b.id];
          const [cur, goal] = b.progress(stats);
          return (
            <div key={b.id} className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", opacity: on ? 1 : 0.8 }}>
              <span className={`seal ${on ? "on" : "off"}`} style={{ flex: "none", width: 48, height: 48, fontSize: b.icon.length > 1 ? 14 : 20 }}>{b.icon}</span>
              <span className="small">
                <b>{b.title}</b><br />
                <span className="muted">{on ? `Earned ${new Date(owned[b.id]).toLocaleDateString()}` : `${b.desc} · ${Math.min(cur, goal)}/${goal}`}</span>
              </span>
            </div>
          );
        })}
        {secret > 0 && (
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <span className="seal off" style={{ width: 48, height: 48 }}>?</span>
            <span className="small muted">{secret} hidden seal{secret > 1 ? "s" : ""}. Keep practicing to find {secret > 1 ? "them" : "it"}.</span>
          </div>
        )}
      </div>
    </div>
  );
}
