"use client";
import { templateFor, semitones } from "../../lib/pitch";

const COL = 100, H = 132, PAD = 12;
const MS_PER_SYLLABLE = 380; // pace of the live line
const RANGE = 8; // semitones above and below your middle
const LABEL = { wrong: "off", unsure: "couldn't tell", missing: "didn't hear it" };

const y = (st) => H / 2 - (Math.max(-RANGE, Math.min(RANGE, st)) / RANGE) * (H / 2 - 10);
const toPath = (pts) => pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join("");
const curve = (vals, col) => toPath(vals.map((v, i) => [col * COL + PAD + (i / Math.max(1, vals.length - 1)) * (COL - 2 * PAD), y(v)]));

// Your live pitch, broken into strokes wherever your voice stops.
function liveStrokes(live, count, refMid) {
  const voiced = live.filter((p) => p.f0).map((p) => semitones(p.f0));
  if (!voiced.length) return [];
  const sorted = [...voiced].sort((a, b) => a - b);
  const mid = refMid ?? (sorted[0] + sorted[sorted.length - 1]) / 2;
  const pace = Math.max(count * MS_PER_SYLLABLE, live[live.length - 1].t);
  return live.reduce((strokes, p) => {
    if (!p.f0) return strokes[strokes.length - 1]?.length ? [...strokes, []] : strokes;
    const at = [(p.t / pace) * count * COL, y(semitones(p.f0) - mid)];
    return strokes.length ? [...strokes.slice(0, -1), [...strokes[strokes.length - 1], at]] : [[at]];
  }, []).filter((s) => s.length > 1);
}

/** The target tone shapes with your voice drawn over them: live while you speak, per syllable once checked. */
export default function ToneLane({ sylls, live = [], analysis, refMid }) {
  const width = sylls.length * COL;
  const results = analysis?.ok ? analysis.results : null;
  return (
    <div className="lane">
      <svg viewBox={`0 0 ${width} ${H}`} role="img" aria-label="Target tone shapes with your pitch drawn over them" style={{ maxWidth: width * 1.5 }}>
        {sylls.map((s, i) => {
          const shape = templateFor(s.tone);
          return shape ? <path key={i} d={curve(shape, i)} className={`lane-target t${s.tone}`} /> : <circle key={i} cx={i * COL + COL / 2} cy={H / 2} r="7" className="lane-dot" />;
        })}
        {results
          ? results.map((r, i) => r.contour.length > 1 && <path key={i} d={curve(r.contour, i)} className={`lane-voice ${r.verdict}`} />)
          : liveStrokes(live, sylls.length, refMid).map((s, i) => <path key={i} d={toPath(s)} className="lane-voice live" />)}
      </svg>
      <div className="lane-text" style={{ gridTemplateColumns: `repeat(${sylls.length}, 1fr)`, maxWidth: width * 1.5 }}>
        {sylls.map((s, i) => {
          const verdict = results?.[i]?.verdict;
          return (
            <div key={i} className={verdict || ""}>
              <span className="zh">{s.char}</span>
              <span className={`py t${s.tone}`}>{s.mark}</span>
              {LABEL[verdict] && <span className="lane-note">{LABEL[verdict]}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
