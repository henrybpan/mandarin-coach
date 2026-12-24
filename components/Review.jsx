"use client";
import { useEffect, useMemo, useState } from "react";
import { schedule, previewIntervals } from "../lib/fsrs";
import { dueCards, bumpDay } from "../lib/store";
import { addXp, XP } from "../lib/game";
import { speak } from "../lib/speech";
import RecordButton from "./RecordButton";
import PitchPlot, { ToneSummary } from "./PitchPlot";

const LEARN_AHEAD = 20 * 60 * 1000;
const BUTTONS = [
  [1, "Again"],
  [2, "Hard"],
  [3, "Good"],
  [4, "Easy"],
];

export default function Review({ state, update, refMid, onDone }) {
  const [revealed, setRevealed] = useState(false);
  const [check, setCheck] = useState(null);
  const [tick, setTick] = useState(0);

  const queue = useMemo(() => {
    const now = Date.now();
    const { due, fresh } = dueCards(state, now);
    if (due.length || fresh.length) return [...due, ...fresh];
    // learn ahead: learning cards due in the next 20 minutes
    return Object.values(state.cards)
      .filter((c) => (c.state === "learning" || c.state === "relearning") && c.due <= now + LEARN_AHEAD)
      .sort((a, b) => a.due - b.due);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, tick]);

  const card = queue[0];
  const rate = state.settings.speechRate;

  useEffect(() => {
    setRevealed(false);
    setCheck(null);
    if (card?.mode === "listen") speak(card.hanzi, rate);
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => {
      if (!card || e.target.closest?.("input,textarea,select")) return;
      if (e.code === "Space") { e.preventDefault(); setRevealed(true); }
      if (revealed && ["1", "2", "3", "4"].includes(e.key)) rate_(Number(e.key));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function rate_(g) {
    const wasNew = card.state === "new";
    update((s) => {
      let next = { ...s, cards: { ...s.cards, [card.id]: schedule(card, g, Date.now(), { retention: s.settings.retention }) } };
      next = bumpDay(next, "reviews");
      if (wasNew) next = bumpDay(next, "newCards");
      return addXp(next, XP.review(g));
    });
    setTick((t) => t + 1);
  }

  if (!card) {
    const learning = Object.values(state.cards).filter((c) => c.state === "learning" || c.state === "relearning");
    return (
      <div className="card" style={{ textAlign: "center", padding: 40 }}>
        <div className="zh" style={{ fontSize: 56 }}>完成</div>
        <h2>All caught up</h2>
        <p className="muted">
          {learning.length ? `${learning.length} learning card${learning.length > 1 ? "s" : ""} will come back shortly.` : "No more cards due today."}
        </p>
        {onDone && <button className="primary" onClick={onDone}>Next: tone drills →</button>}
      </div>
    );
  }

  const previews = previewIntervals(card, Date.now(), { retention: state.settings.retention });
  const counts = { new: queue.filter((c) => c.state === "new").length, learn: queue.filter((c) => c.state === "learning" || c.state === "relearning").length, review: queue.filter((c) => c.state === "review").length };

  return (
    <div>
      <div className="row small muted" style={{ justifyContent: "space-between", marginBottom: 10 }}>
        <span>
          <b style={{ color: "var(--t4)" }}>{counts.new}</b> new · <b className="wrong">{counts.learn}</b> learning · <b className="ok">{counts.review}</b> review
        </span>
        <span>{card.source} · {card.mode === "listen" ? "listening" : "reading"}</span>
      </div>
      <div className="card" style={{ textAlign: "center", minHeight: 300, display: "grid", alignContent: "center", gap: 8 }}>
        {card.mode === "read" || revealed ? (
          <div className="zh" style={{ fontSize: "clamp(56px, 12vw, 96px)", lineHeight: 1.1 }}>{card.hanzi}</div>
        ) : (
          <div>
            <button onClick={() => speak(card.hanzi, rate)} style={{ fontSize: 22, padding: "18px 28px" }}>▶ Play again</button>
            <p className="muted small">What did you hear? Say what it means.</p>
          </div>
        )}
        {revealed ? (
          <>
            <div style={{ fontSize: 24 }}>{card.pinyin}</div>
            <div className="muted" style={{ fontSize: 18 }}>{card.english}</div>
            <div className="row" style={{ justifyContent: "center", marginTop: 8 }}>
              <button onClick={() => speak(card.hanzi, rate)}>▶ Hear it</button>
              <RecordButton label="Say it" expectedText={card.hanzi} recognize={false} refMid={refMid} onResult={(r) => setCheck(r.analysis)} />
            </div>
            {check && (
              <div style={{ textAlign: "left", marginTop: 8 }}>
                <PitchPlot analysis={check} height={180} />
                <ToneSummary analysis={check} />
              </div>
            )}
          </>
        ) : (
          card.mode === "read" && <p className="muted small">Read it aloud, then reveal.</p>
        )}
      </div>
      <div className="row" style={{ marginTop: 14, justifyContent: "center" }}>
        {!revealed ? (
          <button className="primary" style={{ minWidth: 220 }} onClick={() => setRevealed(true)}>Show answer <span className="small">(space)</span></button>
        ) : (
          BUTTONS.map(([g, name]) => (
            <button key={g} className={g === 3 ? "primary" : ""} onClick={() => rate_(g)} style={{ minWidth: 96 }}>
              {name}<br /><span className="small" style={{ opacity: 0.8 }}>{previews[g]}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
