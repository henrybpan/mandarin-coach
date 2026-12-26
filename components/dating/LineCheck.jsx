"use client";
import { cueFor } from "../../lib/dating/engine";
import { TONE_NAMES } from "../../lib/pinyin";
import { playThenSpeak } from "../../lib/speech";

function Compare({ url, text, rate }) {
  return (
    <button onClick={() => playThenSpeak(url, text, rate)}>
      Hear you, then her way
    </button>
  );
}

/** What went wrong with a line and the one thing to change. */
export default function LineCheck({ line, verdict, url, rate, triesLeft, listener = "She" }) {
  const { outcome, slip, missed } = verdict;
  if (outcome === "unheard") return <p className="check-title" role="status">Didn't catch that. It doesn't count, just say it again.</p>;
  if (outcome === "ask") {
    return (
      <div className="check" role="status">
        <p className="check-title">{listener} can't tell if that was <span className="zh">{slip.want}</span> or <span className="zh">{slip.zh}</span> ({slip.en})</p>
        <p className="cue"><b className="zh">{missed[0].char}</b> <span className={`py t${missed[0].tone}`}>{missed[0].mark}</span> {cueFor(missed[0])}</p>
        <p className="small muted">This one's free. Make it obvious.</p>
      </div>
    );
  }
  if (outcome === "clean") {
    return missed.length > 0 ? <p className="muted small" role="status">Close enough. Watch <span className="zh">{missed[0].char}</span> next time. {cueFor(missed[0])}</p> : null;
  }
  const fix = missed.find((m) => m.verdict === "wrong") || missed[0];
  return (
    <div className="check" role="status">
      {slip ? (
        <p className="check-title">
          {listener} heard “{slip.line}”
          <span className="check-pair"><b className="zh bad">{slip.zh}</b> {slip.pinyin}, {slip.en}</span>
        </p>
      ) : (
        <p className="check-title"><span className="zh">{fix.char}</span> {fix.mark} came out {TONE_NAMES[fix.detected]}</p>
      )}
      <p className="cue"><b className="zh">{fix.char}</b> <span className={`py t${fix.tone}`}>{fix.mark}</span> {cueFor(fix)}</p>
      <div className="row">
        <Compare url={url} text={line.zh} rate={rate} />
        <span className="small muted">{triesLeft > 0 ? `${triesLeft} ${triesLeft === 1 ? "try" : "tries"} left` : "Comes back tomorrow"}</span>
      </div>
    </div>
  );
}
