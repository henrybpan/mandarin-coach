"use client";
import { useState } from "react";
import { toPinyin } from "../../lib/pinyin";

/** Chinese with the sound first: you're learning to talk, so pinyin is big and characters are small. */
export function Say({ zh, en, showEn = true }) {
  return (
    <span className="say">
      <span className="say-py">{toPinyin(zh)}</span>
      <span className="zh say-zh">{zh}</span>
      {showEn && en && <span className="say-en">{en}</span>}
    </span>
  );
}

const LABELS = { idle: "Say it", waiting: "Listening…", speaking: "I hear you", working: "One sec" };

export function MicButton({ mic, idle = LABELS.idle, working = LABELS.working, disabled }) {
  const recording = mic.phase === "waiting" || mic.phase === "speaking";
  const label = mic.phase === "idle" ? idle : mic.phase === "working" ? working : LABELS[mic.phase];
  return (
    <button className={`mic ${mic.phase}`} onClick={mic.phase === "idle" ? mic.start : mic.stop} disabled={disabled || mic.phase === "working"} aria-pressed={recording}>{label}</button>
  );
}

/** For when you can't talk out loud. */
export function TypeInstead({ onSend, disabled }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  if (!open) return <button className="quiet" onClick={() => setOpen(true)}>Type instead</button>;
  const send = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text.trim());
    setText("");
  };
  return (
    <form className="type-instead" onSubmit={send}>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Chinese, pinyin or English" aria-label="Type your answer" autoFocus />
      <button type="submit" disabled={disabled || !text.trim()}>Send</button>
    </form>
  );
}

export function PasscodeGate({ wrong, onSubmit, onClose }) {
  const [code, setCode] = useState("");
  return (
    <form className="gate" onSubmit={(e) => { e.preventDefault(); if (code.trim()) onSubmit(code.trim()); }}>
      <h1>What's the passcode?</h1>
      <p className="muted">Talking to her sends your recording to Google's AI on your key, so it's locked. You only enter this once on each device.</p>
      <input type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Passcode" autoFocus />
      {wrong && <p className="wrong" role="alert">That's not it. Try again.</p>}
      <div className="row"><button className="primary big" type="submit">Let me in</button><button type="button" className="quiet" onClick={onClose}>Not now</button></div>
    </form>
  );
}
