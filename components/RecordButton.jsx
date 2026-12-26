"use client";
import { useEffect, useRef, useState } from "react";
import { startCapture } from "../lib/speech";
import { analyzeTones } from "../lib/pitch";
import { syllables } from "../lib/pinyin";

// Tap to start, tap to stop. Records audio, runs Mandarin speech recognition,
// and analyzes tones against `expectedText` (or against what was recognized if none is given).
export default function RecordButton({ expectedText, recognize = true, onResult, label = "Speak", disabled }) {
  const ctl = useRef(null);
  const [state, setState] = useState("idle"); // idle | recording | working
  const [partial, setPartial] = useState("");
  const [error, setError] = useState("");

  const opening = useRef(false); // a second tap while the mic opens must not start another recording
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; ctl.current?.cancel(); };
  }, []);

  async function toggle() {
    if (opening.current) return;
    setError("");
    if (state === "recording") {
      setState("working");
      const c = ctl.current;
      ctl.current = null;
      try {
        const { samples, sampleRate, transcript, url } = await c.stop();
        if (gone.current) return;
        const target = expectedText || transcript;
        const expected = syllables(target);
        const analysis = expected.length ? analyzeTones(samples, sampleRate, expected) : null;
        onResult?.({ transcript, analysis, audioUrl: url, target });
      } catch (e) {
        setError(e.message || "Could not process the recording.");
      }
      setPartial("");
      setState("idle");
      return;
    }
    try {
      opening.current = true;
      const c = await startCapture({ recognize, onPartial: setPartial });
      if (gone.current) { c.cancel(); return; }
      ctl.current = c;
      setState("recording");
    } catch (e) {
      setError(e.name === "NotAllowedError" ? "Microphone permission was denied. Allow it in the browser's address bar." : e.message);
    } finally {
      opening.current = false;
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
