"use client";
import { SCENES } from "../../lib/dating/cast";
import { missedPlays, roastsFor } from "../../lib/dating/boys";

/** The boys roast you, then you practice the lines you blew. `fixed` is set once you've been through them. */
export default function Soondubu({ plays, sniped, crashed, fixed, onPractice, onAgain, onClose }) {
  const missed = missedPlays(plays);
  if (fixed) {
    const right = fixed.filter((p) => p.clean).length;
    return (
      <div className="outcome">
        <img src={SCENES.soondubu.src} alt={SCENES.soondubu.alt} width="768" height="768" />
        <div>
          <h1>Best night of your life</h1>
          <p>You fixed {right} of {missed.length}. And five soondubus are still cheaper than one hot pot.</p>
          <div className="row">
            <button className="primary big" onClick={onAgain}>Run it back</button>
            <button onClick={onClose}>Go home</button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="outcome">
      <img src={SCENES.soondubu.src} alt={SCENES.soondubu.alt} width="768" height="768" />
      <div>
        <h1>Soondubu with the boys</h1>
        <ul className="roasts">
          {roastsFor(plays, { sniped, crashed }).map((r, i) => <li key={i} style={{ animationDelay: `${i * 0.5}s` }}><b>{r.who}</b>{r.text}</li>)}
        </ul>
        <div className="row">
          {missed.length > 0 && <button className="primary big" onClick={onPractice}>Say it right this time</button>}
          <button className={missed.length ? "" : "primary big"} onClick={onAgain}>Run it back</button>
          <button className="quiet" onClick={onClose}>Go home</button>
        </div>
      </div>
    </div>
  );
}
