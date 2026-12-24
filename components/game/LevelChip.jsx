"use client";
import { levelFor, streakInfo } from "../../lib/game";

export default function LevelChip({ state, onClick }) {
  const lvl = levelFor(state.game.xp);
  const st = streakInfo(state.days);
  return (
    <button onClick={onClick} className="row" style={{ border: 0, background: "transparent", padding: "4px 6px", gap: 10, flexWrap: "nowrap" }} aria-label={`Level ${lvl.level}, ${lvl.into} of ${lvl.need} XP, ${st.current}-day streak`}>
      <span className="small" title={`${st.current}-day streak`}>{st.doneToday ? "🔥" : "🕯️"} {st.current}</span>
      <span style={{ display: "grid", gap: 3, width: 74 }}>
        <span className="small" style={{ fontWeight: 700, lineHeight: 1 }}>Lv {lvl.level}</span>
        <span className="bar" style={{ height: 5 }}><span style={{ width: `${lvl.pct}%`, background: "var(--amber)" }} /></span>
      </span>
    </button>
  );
}
