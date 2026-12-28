"use client";
import { CAST, portrait, RIVAL, SCENES } from "../../lib/dating/cast";
import { Say } from "./parts";

function Fixes({ fixes, voice }) {
  if (!fixes.length) return null;
  return (
    <>
      <h2>Say it smoother next time</h2>
      <ul className="missed">
        {fixes.map((f) => (
          <li key={f.zh}><button className="answer" onClick={() => voice(f.zh, "slow")}><Say zh={f.zh} en={f.en} /><span className="small muted">You said “{f.said}”</span></button></li>
        ))}
      </ul>
    </>
  );
}

function Pace({ think, before }) {
  if (!think) return null;
  if (before && think < before) return <p className="earned"><b>{think}s</b> to answer her. It was {before}s the first time.</p>;
  return <p className="earned"><b>{think}s</b> to answer her{before ? `. First time: ${before}s` : ", on a typical turn. The faster run is about getting that down"}.</p>;
}

export function Pulled({ person, night, fast, table, result, before, fixes, pulled, finale, voice, onFaster, onClose }) {
  return (
    <div className="outcome night-end">
      <img src={portrait(person, "charmed")} alt={`${person.name}, smiling at you`} width="768" height="768" />
      <div>
        <h1>{finale ? `You pulled ${person.name}` : fast ? "Same talk, less thinking" : table ? "She left with you" : "She's still talking to you"}</h1>
        <p>{finale ? <>She added you on WeChat. <b>{pulled}/{CAST.length}</b> dumplings.</> : table ? <>{RIVAL.name} is still at the table, paying for the bottle.</> : <><b>You can now:</b> {night.can.toLowerCase()}.</>}</p>
        <Pace think={result.think} before={before} />
        <Fixes fixes={fixes} voice={voice} />
        <div className="row">
          {!fast && <button className="primary big" onClick={onFaster}>Again, faster</button>}
          <button className={fast ? "primary big" : "big"} onClick={onClose}>{fast ? "Back to texts" : "That's enough tonight"}</button>
        </div>
      </div>
    </div>
  );
}

export function LostHer({ gone, table, fast, result, before, fixes, voice, onTable, onBoys, onAgain, onClose }) {
  const scene = table ? SCENES.table : SCENES.gone;
  const title = fast ? "Time's up" : table ? "The Grey Goose won" : gone ? `${RIVAL.name} got her` : "She had to go";
  const why = fast ? "You know this one. It just has to come out faster."
    : table ? "She's having one more. Security says you're not on the list."
      : gone ? `${RIVAL.height}. ${RIVAL.job}. Now she's at the Cluely table.` : `You ran out of night, and ${RIVAL.name} was right there. Now she's at the Cluely table.`;
  return (
    <div className="outcome night-end">
      {!fast && <img src={scene.src} alt={scene.alt} width="768" height="768" />}
      <div>
        <h1>{title}</h1>
        <p>{why}</p>
        {fast && <Pace think={result.think} before={before} />}
        <Fixes fixes={fixes} voice={voice} />
        <div className="row">
          {!table && !fast && <button className="primary big" onClick={onTable}>Crash the Cluely table</button>}
          {fixes.length > 0 && !fast && <button className={table ? "primary big" : "big"} onClick={onBoys}>Fix it over soondubu</button>}
          <button className={fast || (table && !fixes.length) ? "primary big" : "quiet"} onClick={onAgain}>Run it back</button>
          <button className="quiet" onClick={onClose}>Back to texts</button>
        </div>
      </div>
    </div>
  );
}
