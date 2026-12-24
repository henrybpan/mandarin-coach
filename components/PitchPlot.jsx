"use client";
import { templateFor } from "../lib/pitch";
import { TONE_NAMES } from "../lib/pinyin";

const COLORS = { ok: "var(--jade)", wrong: "var(--red)", unsure: "var(--amber)", neutral: "var(--t0)", missing: "var(--t0)" };
const LABEL = { ok: "✓", wrong: "✗", unsure: "?", neutral: "·", missing: "–" };

// Draws each syllable's measured pitch curve (solid) over the ideal tone shape (dashed).
export default function PitchPlot({ analysis, height = 220 }) {
  if (!analysis) return null;
  if (!analysis.ok) return <p className="unsure small">{analysis.reason}</p>;
  const res = analysis.results;
  const W = Math.max(320, res.length * 110), H = height, top = 16, bottom = 64;
  const colW = W / res.length;
  const y = (st) => top + ((8 - Math.max(-8, Math.min(8, st))) / 16) * (H - top - bottom);
  const path = (vals, x0, w) =>
    vals.map((v, i) => `${i ? "L" : "M"}${(x0 + 12 + (i / Math.max(1, vals.length - 1)) * (w - 24)).toFixed(1)},${y(v).toFixed(1)}`).join("");

  return (
    <div style={{ overflowX: "auto" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: Math.min(W, 520), display: "block" }} role="img" aria-label="Your pitch curves compared with ideal tone shapes">
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--line)" strokeDasharray="2 4" />
        {res.map((r, i) => {
          const x0 = i * colW;
          const tpl = templateFor(r.tone);
          const color = COLORS[r.verdict] || "var(--ink)";
          return (
            <g key={i}>
              {i > 0 && <line x1={x0} x2={x0} y1={top} y2={H - bottom + 8} stroke="var(--line)" />}
              {tpl && <path d={path(tpl, x0, colW)} fill="none" stroke={`var(--t${r.tone})`} strokeWidth="6" strokeOpacity="0.22" strokeLinecap="round" strokeDasharray="1 10" />}
              {r.contour?.length > 1 && <path d={path(r.contour, x0, colW)} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
              <text x={x0 + colW / 2} y={H - 38} textAnchor="middle" fontSize="24" className="zh" fill="var(--ink)">{r.char}</text>
              <text x={x0 + colW / 2} y={H - 14} textAnchor="middle" fontSize="14" fill={color}>
                {r.mark} {LABEL[r.verdict]}{r.verdict === "wrong" || r.verdict === "unsure" ? ` heard ${r.detected}` : ""}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ToneSummary({ analysis }) {
  if (!analysis?.ok) return null;
  const issues = analysis.results.filter((r) => r.verdict === "wrong" || r.verdict === "unsure");
  if (!issues.length) return <p className="ok small" style={{ margin: "6px 0 0" }}>Tones sound right. Nice.</p>;
  return (
    <ul className="small" style={{ margin: "6px 0 0", paddingLeft: 18 }}>
      {issues.map((r, i) => (
        <li key={i} className={r.verdict}>
          <span className="zh">{r.char}</span> {r.mark}: should be {TONE_NAMES[r.tone]}, sounded like {TONE_NAMES[r.detected]}
          {r.verdict === "unsure" ? " (not certain)" : ""}
        </li>
      ))}
    </ul>
  );
}
