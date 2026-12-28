"use client";
import { useEffect, useState } from "react";
import { portrait } from "../../lib/dating/cast";
import { MAX_TURNS, thinkTime } from "../../lib/nights/progress";
import Threat from "../dating/Threat";
import { useTalk } from "../../lib/nights/useTalk";
import { MicButton, Say, TypeInstead } from "./parts";

export const FAST_SECONDS = 90;

function Goals({ goals, reached }) {
  return (
    <ul className="goals" aria-label="What you're trying to do">
      {goals.map((g) => <li key={g.id} className={reached.includes(g.id) ? "done" : ""}>{g.text}</li>)}
    </ul>
  );
}

/** What she thinks you said, and the way to say it if you've earned the answer. */
function Repair({ her, again, voice }) {
  if (!her?.heard && !her?.teach) return null;
  const show = her.teach || ((again || her.understood === "yes") && her.better);
  return (
    <div className="repair" role="status">
      {her.heard && <p className="small muted">She heard “{her.heard}”{her.understood === "no" && !her.teach ? " and has no idea what that means" : ""}</p>}
      {show && <button className="answer" onClick={() => voice(show.zh, "slow")}><Say zh={show.zh} en={show.en} /><span className="small muted">{her.teach ? "That's how you say it. Tap to hear it" : "Smoother this way. Tap to hear it"}</span></button>}
    </div>
  );
}

function useCountdown(on, seconds, onZero) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!on) return undefined;
    if (left <= 0) { onZero(); return undefined; }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [on, left]); // eslint-disable-line react-hooks/exhaustive-deps
  return left;
}

export default function Talk({ person, scene, night, place, goals, words, review, twist, threat, fast, ask, voice, onEnd, onLeave }) {
  const [english, setEnglish] = useState(false);
  const [lines, setLines] = useState(!fast); // on the fast run you go by ear
  const [stay, setStay] = useState(false); // done with the goals but still talking
  const [idle, setIdle] = useState(true); // mic hasn't been tapped yet
  const talk = useTalk({ night: night.id, place, goals, review, twist, threat, ask, voice, handsFree: !idle, stay, maxTurns: place === "table" ? 5 : undefined });
  const { her, turns, reached, step, gone, over, won, mic, talking } = talk;
  const result = () => ({ turns, won: won && !gone, gone, reached, think: thinkTime(turns) });
  const end = () => onEnd(result());
  const left = useCountdown(Boolean(fast && her && !over), FAST_SECONDS, end);
  const says = gone ? threat.leaving : her && { zh: her.say.zh, en: her.say.en };
  const mood = gone ? null : her?.mood;
  const wasAgain = turns.length > 1 && turns[turns.length - 2].understood !== "yes";
  const src = scene ? scene.moods?.[mood] || scene.src : portrait(person, mood);
  const reveal = (what) => { talk.help(); what(true); };
  useEffect(() => { setEnglish(false); if (fast) setLines(false); }, [her, fast]);

  return (
    <div className={turns.length ? "date checked" : "date"}>
      <header className="date-top">
        <button className="quiet" onClick={() => onLeave(result())}>Leave</button>
        <span className="small muted">{fast ? "Same goals, by ear" : place === "table" ? "The Cluely table. One shot." : night.title}</span>
        {fast && <b className={left <= 15 ? "wrong" : ""}>{left}s</b>}
      </header>
      <section className="her">
        <div className="her-view">
          <img src={src} alt={scene ? scene.alt : `${person.name}${mood ? `, looking ${mood}` : ""}`} width="768" height="768" />
          <Threat threat={threat} step={step} />
        </div>
        <button className={talking ? "bubble talking" : "bubble"} disabled={!says} onClick={() => says && voice(says.zh, "slow")} aria-label={says ? "Hear her again, slower" : "She's about to say something"}>
          {!says ? <span className="dots">…</span> : lines || gone ? <Say zh={says.zh} en={says.en} showEn={english || gone} /> : <span className="say-py">Tap to hear it again</span>}
        </button>
      </section>
      <section className="you">
        <Goals goals={goals} reached={reached} />
        {!gone && mic.phase === "idle" && <Repair her={her} again={wasAgain} voice={voice} />}
        {(talk.error || mic.error) && <p className="wrong" role="alert">{talk.error || mic.error}</p>}
        {talk.helped && !over && <ul className="helpers">{words.map((w) => <li key={w.zh}><button onClick={() => voice(w.zh, "slow")}><Say zh={w.zh} en={w.en} /></button></li>)}</ul>}
        <div className="speak-actions">
          {over && won && !gone && !fast && place !== "table" && turns.length < MAX_TURNS && <button className="big" onClick={() => { setStay(true); mic.start(); }}>Keep talking</button>}
          {over ? <button className="primary big" onClick={end} autoFocus>{gone ? "…okay" : "See how it went"}</button>
            : !her && talk.error ? <button className="primary big" onClick={talk.retry}>Try again</button>
              : <MicButton mic={{ ...mic, start: () => { setIdle(false); mic.start(); } }} idle={idle ? "Answer her" : "Go ahead"} working="She's thinking" disabled={!her || talk.thinking} />}
        </div>
        {!over && her && mic.phase !== "working" && (
          <div className="row aids">
            {!lines && <button className="quiet" onClick={() => reveal(setLines)}>Show what she said</button>}
            {lines && !english && <button className="quiet" onClick={() => setEnglish(true)}>What does that mean?</button>}
            {!talk.helped && <button className="quiet" onClick={talk.help}>I'm stuck</button>}
            <TypeInstead onSend={talk.type} disabled={talk.thinking} />
          </div>
        )}
        {idle && her && !over && <p className="small muted">Say anything you want. Don't know the word? Just ask her in English.</p>}
      </section>
    </div>
  );
}
