"use client";
import { useMemo, useState } from "react";
import { HSK1 } from "../lib/deck";
import { syllables } from "../lib/pinyin";
import { speak } from "../lib/speech";
import RecordButton from "./RecordButton";
import PitchPlot, { ToneSummary } from "./PitchPlot";
import { bumpDay } from "../lib/store";
import { addXp, patchGame, XP, comboAfter } from "../lib/game";

const SETS = {
  "Four tones": ["妈麻马骂", "八拔把爸", "汤糖躺烫", "衣姨椅意", "诗十使是", "夫福府父", "通同统痛", "呼胡虎户"],
  Words: HSK1.filter((w) => [...w.hanzi].length === 2).map((w) => w.hanzi),
  Phrases: [
    "你好", "谢谢你", "我很好", "你叫什么名字", "我叫亨利", "很高兴认识你", "我想喝茶", "这个多少钱", "我不知道",
    "我是美国人", "你会说英语吗", "我在学汉语", "厕所在哪儿", "太贵了", "我们走吧", "奶奶你好", "我很想你们", "你吃饭了吗",
  ],
};

const pick = (arr, not) => {
  let x;
  do x = arr[Math.floor(Math.random() * arr.length)];
  while (arr.length > 1 && x === not);
  return x;
};

export default function ToneTrainer({ state, update, refMid, onVoice, onDone }) {
  const [set, setSet] = useState("Four tones");
  const [item, setItem] = useState(() => SETS["Four tones"][0]);
  const [result, setResult] = useState(null);
  const sylls = useMemo(() => syllables(item), [item]);
  const rate = state.settings.speechRate;
  const combo = state.game?.combo || 0;

  const recent = state.toneLog.slice(-50);
  const acc = recent.length ? Math.round((100 * recent.reduce((s, x) => s + x.correct, 0)) / recent.reduce((s, x) => s + x.total, 0)) : null;

  function onResult({ analysis }) {
    setResult(analysis);
    if (!analysis?.ok) return;
    onVoice?.(analysis.uttMid);
    const scored = analysis.results.filter((r) => r.tone !== 0);
    const correct = scored.filter((r) => r.verdict === "ok").length;
    const total = scored.length;
    update((s) => {
      let next = bumpDay({ ...s, toneLog: [...s.toneLog, { t: Date.now(), item, correct, total }].slice(-500) }, "toneDrills");
      next = patchGame(next, (g) => {
        const combo = comboAfter(g.combo, correct, total);
        const perfect = total > 0 && correct === total;
        return { combo, bestCombo: Math.max(g.bestCombo, combo), perfectDrills: g.perfectDrills + (perfect ? 1 : 0) };
      });
      return addXp(next, XP.toneDrill(correct, total));
    });
  }

  function next(nextSet = set) {
    setResult(null);
    setItem(pick(SETS[nextSet], item));
  }

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <div className="row" role="tablist">
          {Object.keys(SETS).map((k) => (
            <button key={k} role="tab" aria-selected={k === set} className={k === set ? "primary" : ""} onClick={() => { setSet(k); next(k); }}>{k}</button>
          ))}
        </div>
        <span className="small muted">
          {acc == null ? "No drills yet" : `Last 50 drills: ${acc}% tones right`}
          {combo > 0 && <b className="ok" style={{ marginLeft: 10 }} aria-live="polite">连 ×{combo} perfect in a row</b>}
        </span>
      </div>

      <div className="card" style={{ textAlign: "center" }}>
        <div className="zh" style={{ fontSize: "clamp(44px, 10vw, 80px)", lineHeight: 1.15, letterSpacing: set === "Four tones" ? "0.3em" : 0 }}>{item}</div>
        <div style={{ fontSize: 22 }}>
          {sylls.map((s, i) => (
            <span key={i} style={{ color: `var(--t${s.tone})`, marginRight: 6 }}>{s.mark}</span>
          ))}
        </div>
        {sylls.some((s) => s.tone !== s.written) && (
          <p className="small muted">Tone change applied: {sylls.filter((s) => s.tone !== s.written).map((s) => `${s.char} is said as tone ${s.tone}`).join(", ")}.</p>
        )}
        <p className="small muted">Colors: <span style={{ color: "var(--t1)" }}>1 high</span> · <span style={{ color: "var(--t2)" }}>2 rising</span> · <span style={{ color: "var(--t3)" }}>3 low dip</span> · <span style={{ color: "var(--t4)" }}>4 falling</span></p>
        <div className="row" style={{ justifyContent: "center" }}>
          <button onClick={() => speak(set === "Four tones" ? [...item].join("，") : item, rate)}>▶ Hear it</button>
          <RecordButton label="Record" expectedText={item} recognize={false} refMid={refMid} onResult={onResult} />
          <button onClick={() => next()}>Skip →</button>
        </div>
        {result && (
          <div style={{ textAlign: "left", marginTop: 14 }}>
            <PitchPlot analysis={result} />
            <ToneSummary analysis={result} />
            <p className="small muted">Solid line = your voice. Faint dotted line = the ideal tone shape. Pause briefly between syllables for the most accurate reading.</p>
            <div className="row">
              <button className="primary" onClick={() => next()}>Next →</button>
              {onDone && <button onClick={onDone}>Done: go to tutor →</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
