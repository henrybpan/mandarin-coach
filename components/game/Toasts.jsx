"use client";
import { useEffect, useRef, useState } from "react";
import { BADGES, levelFor } from "../../lib/game";

const TOAST_MS = { xp: 1800, badge: 6000, level: 9000 };

// Watches game state and announces XP, new badges and level-ups. Purely derived
// from state diffs, so state updaters stay free of side effects.
export default function Toasts({ state, update, quietRef }) {
  const prev = useRef(null);
  const [items, setItems] = useState([]);

  useEffect(() => {
    const g = state.game;
    const before = prev.current;
    prev.current = g;
    if (!before) return;
    if (quietRef?.current) {
      quietRef.current = false; // progress arriving from another device: no celebration
      return;
    }
    const out = [];
    const gained = g.xp - before.xp;
    if (gained > 0) out.push({ kind: "xp", text: `+${gained} XP` });
    for (const id of Object.keys(g.badges)) {
      if (before.badges[id]) continue;
      const b = BADGES.find((x) => x.id === id);
      if (b) out.push({ kind: "badge", badge: b });
    }
    const a = levelFor(before.xp), z = levelFor(g.xp);
    if (z.level > a.level) out.push({ kind: "level", lvl: z });
    if (!out.length) return;
    const stamped = out.map((t, i) => ({ ...t, id: `${Date.now()}-${i}-${Math.random()}` }));
    setItems((xs) => [...xs, ...stamped].slice(-5));
    stamped.forEach((t) => setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== t.id)), TOAST_MS[t.kind]));
  }, [state.game]);

  const dismiss = (id) => setItems((xs) => xs.filter((x) => x.id !== id));
  const raiseLevel = (t) => {
    update((s) => ({ ...s, settings: { ...s.settings, level: t.lvl.tutorLevel } }));
    dismiss(t.id);
  };

  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.kind === "xp" && <b className="unsure">{t.text}</b>}
          {t.kind === "badge" && (
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <span className="seal on" style={{ width: 44, height: 44, fontSize: 16 }}>{t.badge.icon}</span>
              <span><b>{t.badge.title}</b><br /><span className="small muted">{t.badge.desc}</span></span>
            </div>
          )}
          {t.kind === "level" && (
            <div>
              <b>Level {t.lvl.level} · <span className="zh">{t.lvl.zh}</span> {t.lvl.title}</b>
              {state.settings.level !== t.lvl.tutorLevel ? (
                <>
                  <p className="small muted" style={{ margin: "4px 0 8px" }}>You're ready for a step up. Want Lǎoshī to speak at {t.lvl.tutorLevel} level?</p>
                  <div className="row"><button className="primary" onClick={() => raiseLevel(t)}>Yes, level up the tutor</button><button onClick={() => dismiss(t.id)}>Not yet</button></div>
                </>
              ) : <p className="small muted" style={{ margin: "4px 0 0" }}>Keep going: the next level is closer than it looks.</p>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
