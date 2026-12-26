"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { addInterest, interestFor, judgeLine, MAX_ATTEMPTS, moveRival, RIVAL_ARRIVES, WIN_AT } from "../../lib/dating/engine";
import { portrait, RIVAL } from "../../lib/dating/cast";
import { syllables, toPinyin } from "../../lib/pinyin";
import { tally } from "../../lib/pitch";
import { speak } from "../../lib/speech";
import { useSpeakLine } from "../../lib/useSpeakLine";
import LineCheck from "./LineCheck";
import ToneLane from "./ToneLane";

const MIC_LABEL = { idle: "Say it", waiting: "Go ahead, I'm listening", speaking: "Listening. Stops when you do", working: "Checking your tones" };
const which = (slip) => ({ zh: `${slip.want}还是${slip.zh}？`, en: `${slip.want} or ${slip.zh}?` });
const FREE = ["unheard", "ask"]; // outcomes that never use up a try
const HUH = { zh: "什么？再说一次。", en: "What? Say that again." };

function Interest({ value }) {
  return (
    <div className="interest" role="meter" aria-label="Her interest" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <span style={{ width: `${value}%` }} className={value >= WIN_AT ? "won" : ""} />
      <i style={{ left: `${WIN_AT}%` }} title={`${WIN_AT} gets you her number`} />
    </div>
  );
}

function Choice({ kind, line, onPick }) {
  return (
    <button className={`choice ${kind}`} onClick={() => onPick(kind)}>
      <span className="choice-kind">{kind === "bold" ? "Bold" : "Safe"} <b>+{interestFor(kind, 1)}</b></span>
      <span className="zh">{line.zh}</span>
      <span className="small muted">{line.en}</span>
    </button>
  );
}

/** He gets bigger every time you say the wrong word. */
function Rival({ step }) {
  return (
    <>
      <img className="rival" data-step={step} src={RIVAL.img} alt="" />
      <p className="rival-note" data-step={step} role="status">{RIVAL.status[step]} <span>{RIVAL.height}</span></p>
    </>
  );
}

function Speak({ line, kind, attempt, last, refMid, rate, onSpoken, onNext, nextLabel, gone, listener }) {
  const sylls = useMemo(() => syllables(line.zh), [line]);
  const { phase, live, error, start, stop } = useSpeakLine({ text: line.zh, onResult: onSpoken });
  const outcome = last?.verdict.outcome;
  const over = gone || outcome === "clean" || (outcome && !FREE.includes(outcome) && attempt >= MAX_ATTEMPTS);
  const recording = phase !== "idle";
  return (
    <div className="speak">
      <p className="speak-en">{line.en}{kind === "bold" && !last && <span className="muted"> Mind the tones on this one.</span>}</p>
      <ToneLane sylls={sylls} live={live} analysis={recording ? null : last?.analysis} refMid={refMid} />
      {last && !recording && <LineCheck line={line} verdict={last.verdict} url={last.url} rate={rate} triesLeft={MAX_ATTEMPTS - attempt} listener={listener} />}
      {error && <p className="wrong small" role="alert">{error}</p>}
      <div className="speak-actions">
        {over && !recording ? (
          <button className="primary big" onClick={onNext} autoFocus>{nextLabel}</button>
        ) : (
          <button className={`mic ${phase}`} onClick={phase === "idle" ? start : stop} disabled={phase === "working"} aria-pressed={recording}>
            {last && phase === "idle" ? "Try it again" : MIC_LABEL[phase]}
          </button>
        )}
        {!recording && !over && <button onClick={() => speak(line.zh, rate)}>Hear it first</button>}
      </div>
    </div>
  );
}

/**
 * Plays a list of beats with one person. Each beat has what she says plus a safe and/or bold line;
 * a beat with only one line skips the choice (used when she brings up old mistakes).
 * scene replaces her portrait when it isn't her you're talking to (the boys).
 * onEnd({ plays, interest, finished, sniped }) fires once: on the last line, when the rival gets there, or when you leave.
 */
export default function DateScreen({ person, scene, title, beats, rival = false, refMid, rate, onVoice, onEnd }) {
  const only = (beat) => (beat.safe && beat.bold ? null : beat.bold ? "bold" : "safe");
  const [at, setAt] = useState(0);
  const [kind, setKind] = useState(() => only(beats[0]));
  const [attempt, setAttempt] = useState(0);
  const [last, setLast] = useState(null);
  const [asked, setAsked] = useState(false); // she double-checks a trap word once per line
  const [plays, setPlays] = useState([]);
  const [interest, setInterest] = useState(0);
  const [step, setStep] = useState(0); // how close the rival is
  const gone = rival && step >= RIVAL_ARRIVES;
  const beat = beats[at];
  const line = kind ? beat[kind] : null;
  const outcome = last?.verdict.outcome;

  const mood = gone ? null : outcome === "clean" ? "charmed" : outcome === "slip" || outcome === "miss" ? "offended" : null;
  const says = gone ? RIVAL.leaving : outcome === "clean" ? beat.yes || line.yes : outcome === "slip" ? beat.react?.(last.verdict.slip) || last.verdict.slip.react : outcome === "ask" ? which(last.verdict.slip) : outcome === "miss" ? HUH : beat.she;

  useEffect(() => { speak(says.zh, rate); }, [says.zh, last]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSpoken = useCallback(({ analysis, url }) => {
    const verdict = judgeLine(line, analysis, { asked });
    if (analysis?.ok) onVoice?.(analysis.uttMid);
    setLast({ analysis, url, verdict });
    if (verdict.outcome === "ask") setAsked(true);
    if (FREE.includes(verdict.outcome)) return;
    const tries = attempt + 1;
    setAttempt(tries);
    const clean = verdict.outcome === "clean";
    if (rival) setStep((s) => moveRival(s, { outcome: verdict.outcome, kind, attempt: tries }));
    if (clean) setInterest((n) => addInterest(n, interestFor(kind, tries)));
    const score = tally(analysis.results);
    setPlays((ps) => {
      const before = ps.find((p) => p.lineId === line.id);
      const heard = before?.heard || verdict.slip?.en || "";
      const play = { lineId: line.id, zh: line.zh, kind, attempts: tries, clean, heard, ...score };
      return [...ps.filter((p) => p.lineId !== line.id), play];
    });
  }, [line, kind, attempt, asked, rival, onVoice]);

  const next = () => {
    if (gone || at + 1 >= beats.length) { onEnd({ plays, interest, finished: true, sniped: gone }); return; }
    setAt(at + 1);
    setKind(only(beats[at + 1]));
    setAttempt(0);
    setLast(null);
    setAsked(false);
  };

  return (
    <div className={last ? "date checked" : "date"}>
      <header className="date-top">
        <button className="quiet" onClick={() => onEnd({ plays, interest, finished: false, sniped: false })}>Leave</button>
        {rival ? <Interest value={interest} /> : <span className="small muted">{title}</span>}
        <span className="small muted">{at + 1}/{beats.length}</span>
      </header>
      <section className="her">
        <div className="her-view">
          <img src={scene ? scene.src : portrait(person, mood)} alt={scene ? scene.alt : `${person.name}${mood ? `, looking ${mood}` : ""}`} width="768" height="768" />
          {rival && <Rival step={step} />}
        </div>
        <button className="bubble" onClick={() => speak(says.zh, rate)} aria-label={`Replay: ${says.en}`} key={says.zh}>
          <span className="zh">{says.zh}</span>
          <span className="py">{toPinyin(says.zh)}</span>
          <span className="small">{says.en}</span>
        </button>
      </section>
      <section className="you">
        {line ? (
          <Speak key={line.id} line={line} kind={kind} attempt={attempt} last={last} refMid={refMid} rate={rate} onSpoken={onSpoken} onNext={next} gone={gone} listener={scene ? "The boys" : "She"} nextLabel={gone ? "…okay" : at + 1 >= beats.length ? "See how it went" : "Keep talking"} />
        ) : (
          <div className="choices"><Choice kind="safe" line={beat.safe} onPick={setKind} /><Choice kind="bold" line={beat.bold} onPick={setKind} /></div>
        )}
      </section>
    </div>
  );
}
