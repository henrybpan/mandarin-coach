"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cueFor } from "../../lib/dating/engine";
import { syllables } from "../../lib/pinyin";
import { meetSteps, retryLater } from "../../lib/nights/steps";
import { useSpeakLine } from "../../lib/useSpeakLine";
import ToneLane from "../dating/ToneLane";
import { MicButton, Say } from "./parts";

/** A new word: hear it, see what it means, say it back. Tones are checked here, on single words, where the checker is reliable. */
function NewWord({ item, voice, refMid, onVoice, onNext }) {
  const sylls = useMemo(() => syllables(item.zh), [item]);
  const [last, setLast] = useState(null);
  const onResult = useCallback(({ analysis }) => {
    if (analysis?.ok) onVoice?.(analysis.uttMid);
    setLast(analysis);
  }, [onVoice]);
  const mic = useSpeakLine({ text: item.zh, onResult });
  const off = last?.ok ? last.results.find((r) => r.verdict === "wrong") : null;
  useEffect(() => { voice(item.zh, "slow"); }, [item]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <button className="word-card" onClick={() => voice(item.zh, "slow")} aria-label={`Hear it again: ${item.en}`}>
        <span className="word-pic" aria-hidden="true">{item.pic}</span>
        <b className="word-en">{item.en}</b>
        <span className="small muted">Tap to hear it again</span>
      </button>
      <ToneLane sylls={sylls} live={mic.live} analysis={mic.phase === "idle" ? last : null} refMid={refMid} />
      <p className="lane-tip" role="status">
        {!last ? "Copy the shape with your voice." : !last.ok ? "Didn't catch that. Try it a bit louder." : off ? <><b className="zh">{off.char}</b> {cueFor(off)}</> : last.results.some((r) => r.verdict === "unsure") ? "Close enough. Go again or move on." : "That's it."}
      </p>
      {mic.error && <p className="wrong small" role="alert">{mic.error}</p>}
      <div className="speak-actions">
        <MicButton mic={mic} idle={last ? "Say it again" : "Say it back"} working="Checking your tones" />
        <button onClick={onNext} className={last?.ok && !off ? "primary" : ""}>Next</button>
      </div>
    </>
  );
}

function PickByEar({ step, voice, onRight, onWrong }) {
  const [chosen, setChosen] = useState(null);
  const { item, options } = step;
  const right = chosen?.zh === item.zh;
  useEffect(() => { voice(item.zh); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <p className="ask">What did she say?</p>
      <button className="replay" onClick={() => voice(item.zh, "slow")}>Hear it again, slower</button>
      <div className="picks">
        {options.map((o) => (
          <button key={o.zh} disabled={Boolean(chosen)} onClick={() => setChosen(o)} className={chosen && o.zh === item.zh ? "right" : chosen?.zh === o.zh ? "off" : ""}>
            {o.pic && <span className="pick-pic" aria-hidden="true">{o.pic}</span>}{o.en}
          </button>
        ))}
      </div>
      {chosen && (
        <div className="after-pick" role="status">
          <Say zh={item.zh} en={item.en} />
          <button className="primary big" onClick={right ? onRight : onWrong} autoFocus>{right ? "Next" : "Got it, ask me later"}</button>
        </div>
      )}
    </>
  );
}

export default function Meet({ night, voice, prepare, refMid, onVoice, onDone }) {
  const [steps, setSteps] = useState(() => meetSteps(night));
  const [at, setAt] = useState(0);
  const step = steps[at];
  const next = () => (at + 1 >= steps.length ? onDone() : setAt(at + 1));
  useEffect(() => { const soon = steps[at + 1]; if (soon) prepare(soon.item.zh, soon.type === "meet" ? "slow" : "talk"); }, [at, steps, prepare]);
  return (
    <section className="stage" key={at}>
      <div className="bar" role="progressbar" aria-label="Listening round" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={at}><span style={{ width: `${(100 * at) / steps.length}%` }} /></div>
      {step.type === "meet"
        ? <NewWord item={step.item} voice={voice} refMid={refMid} onVoice={onVoice} onNext={next} />
        : <PickByEar step={step} voice={voice} onRight={next} onWrong={() => { setSteps((s) => retryLater(s, at)); setAt(at + 1); }} />}
    </section>
  );
}
