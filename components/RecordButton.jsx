"use client";
import { useRef, useState } from "react";
import { startCapture } from "../lib/speech";
import { analyzeTones } from "../lib/pitch";
import { syllables } from "../lib/pinyin";

// Tap to start, tap to stop. Records audio, runs Mandarin speech recognition,
// and analyzes tones against `expectedText` (or against what was recognized if none is given).
export default function RecordButton({ expectedText, recognize = true, refMid = null, onResult, label = "Speak", disabled }) {
  const ctl = useRef(null);
  const [state, setState] = useState("idle"); // idle | recording | working
  const [partial, setPartial] = useState("");
  const [error, setError] = useState("");

  async function toggle() {
    setError("");
    if (state === "recording") {
      setState("working");
      try {
        const { samples, sampleRate, transcript, url } = await ctl.current.stop();
        const target = expectedText || transcript;
        const expected = syllables(target);
        const analysis = expected.length ? analyzeTones(samples, sampleRate, expected, refMid) : null;
        onResult?.({ transcript, analysis, audioUrl: url, target });
      } catch (e) {
        setError(e.message || "Could not process the recording.");
      }
      setPartial("");
      setState("idle");
      return;
    }
    try {
      ctl.current = await startCapture({ recognize, onPartial: setPartial });
      setState("recording");
    } catch (e) {
      setError(e.name === "NotAllowedError" ? "Microphone permission was denied. Allow it in the browser's address bar." : e.message);
    }
  }

  return (
    <div>
      <button className={state === "recording" ? "primary" : ""} onClick={toggle} disabled={disabled || state === "working"} aria-pressed={state === "recording"}>
        {state === "recording" ? "■ Stop" : state === "working" ? "Analyzing…" : `● ${label}`}
      </button>
      {state === "recording" && <span className="muted small zh" style={{ marginLeft: 10 }}>{partial || "Listening…"}</span>}
      {error && <p className="wrong small">{error}</p>}
    </div>
  );
}
