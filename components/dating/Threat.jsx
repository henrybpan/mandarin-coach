"use client";

/** He gets bigger every time you say the wrong word. */
function Walker({ src, step }) {
  return <img className="rival" data-step={step} src={src} alt="" />;
}

/** A frosted bottle that empties one pour at a time. */
function Bottle({ step, limit }) {
  const top = 46, bottom = 156;
  const y = top + ((bottom - top) * step) / limit;
  return (
    <svg className="bottle" viewBox="0 0 60 164" aria-hidden="true">
      <clipPath id="bottle-shape"><path d="M23 4h14v30c0 8 15 10 15 26v90c0 6-4 10-10 10H18c-6 0-10-4-10-10V60c0-16 15-18 15-26z" /></clipPath>
      <g clipPath="url(#bottle-shape)">
        <rect className="bottle-glass" width="60" height="164" />
        <rect className="bottle-fill" width="60" height="120" style={{ transform: `translateY(${y}px)` }} />
        <rect className="bottle-cap" width="60" height="16" />
      </g>
      <text x="30" y="104" textAnchor="middle" className="zh">灰鹅</text>
    </svg>
  );
}

/** What's about to take her away, and how close it is. */
export default function Threat({ threat, step }) {
  const worst = step >= threat.limit - 1;
  return (
    <>
      {threat.img ? <Walker src={threat.img} step={step} /> : <Bottle step={step} limit={threat.limit} />}
      <p className={worst ? "threat-note hot" : "threat-note"} role="status">{threat.status[step]} {threat.height && <span>{threat.height}</span>}</p>
    </>
  );
}
