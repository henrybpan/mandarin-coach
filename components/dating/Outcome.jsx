"use client";
import { CAST, portrait, RIVAL, SCENES } from "../../lib/dating/cast";
import { lineById } from "../../lib/dating/vivian";
import { toPinyin } from "../../lib/pinyin";
import { WIN_AT } from "../../lib/dating/engine";
import { missedPlays } from "../../lib/dating/boys";

function Missed({ plays }) {
  if (!plays.length) return null;
  return (
    <>
      <h2>She'll bring these up tomorrow</h2>
      <ul className="missed">
        {plays.map((p) => {
          const line = lineById(p.lineId);
          return <li key={p.lineId}><span className="zh">{line.zh}</span><span className="muted small">{p.heard ? `she heard “${p.heard}”` : line.en}</span></li>;
        })}
      </ul>
    </>
  );
}

/** You lost her. Crash the table for one shot at getting her back, or go straight to soondubu. */
export function Lost({ person, sniped, interest, onTable, onBoys, onAgain }) {
  return (
    <div className="outcome">
      <img src={SCENES.gone.src} alt={SCENES.gone.alt} width="768" height="768" />
      <div>
        <h1>{sniped ? `${RIVAL.name} got her` : `${person.name} went to his table`}</h1>
        <p>{RIVAL.height}. {RIVAL.job}. She didn't even say bye. Now she's at the Cluely table.</p>
        {!sniped && <p className="muted">You got to {interest} and needed {WIN_AT}. Bold lines are how you get there.</p>}
        <div className="row">
          <button className="primary big" onClick={onTable}>Crash the Cluely table</button>
          <button className="big" onClick={onBoys}>Get soondubu with the boys</button>
          <button className="quiet" onClick={onAgain}>Run it back</button>
        </div>
      </div>
    </div>
  );
}

/** The bottle won. */
export function Bottled({ onBoys, onAgain }) {
  return (
    <div className="outcome">
      <img src={SCENES.table.src} alt={SCENES.table.alt} width="768" height="768" />
      <div>
        <h1>The Grey Goose won</h1>
        <p>She's having one more. Security says you're not on the list for this table.</p>
        <div className="row">
          <button className="primary big" onClick={onBoys}>Get soondubu with the boys</button>
          <button onClick={onAgain}>Run it back</button>
        </div>
      </div>
    </div>
  );
}

/** You pulled her, or she's deciding whether to forgive you. */
export default function Outcome({ person, makeup, table, plays, ending, pulled, onClose, onAgain }) {
  const missed = missedPlays(plays);
  const title = !makeup ? `You pulled ${person.name}${table ? " off the Cluely table" : ""}` : missed.length ? "She's still not over it" : "Okay, you're forgiven";
  return (
    <div className="outcome">
      <img src={portrait(person, makeup && missed.length ? "offended" : "charmed")} alt="" width="768" height="768" />
      <div>
        <h1>{title}</h1>
        {ending && <p className="ending"><span className="zh">{ending.zh}</span> <span className="muted">{toPinyin(ending.zh)} {ending.en}</span></p>}
        {!makeup && <p className="earned"><b>{pulled}/{CAST.length}</b> dumplings pulled</p>}
        <Missed plays={missed} />
        <div className="row">
          <button className="primary big" onClick={onClose}>Back to texts</button>
          {onAgain && <button onClick={onAgain}>Run it back</button>}
        </div>
      </div>
    </div>
  );
}
