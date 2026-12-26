"use client";
// One tap to talk: starts recording, streams your pitch while you speak, stops by itself, then checks your tones.
import { useCallback, useEffect, useRef, useState } from "react";
import { startCapture, stopSound } from "./speech";
import { analyzeTones } from "./pitch";
import { syllables } from "./pinyin";
import { newGate, stepGate } from "./voiceGate";

const maxSpeechMs = (count) => 2500 + count * 700;

export function useSpeakLine({ text, onResult }) {
  const [phase, setPhase] = useState("idle"); // idle | waiting | speaking | working
  const [live, setLive] = useState([]);
  const [error, setError] = useState("");
  const control = useRef(null);
  const gate = useRef(null);
  const lastUrl = useRef(null); // only the latest recording can be replayed
  const session = useRef(0); // a stopped or unmounted session must not report back

  useEffect(() => () => {
    session.current += 1;
    control.current?.cancel();
    stopSound();
    if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
  }, []);

  const finish = useCallback(async (id) => {
    const c = control.current;
    if (!c || id !== session.current) return;
    control.current = null;
    setPhase("working");
    try {
      const { samples, sampleRate, url } = await c.stop();
      if (id !== session.current) { URL.revokeObjectURL(url); return; }
      if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
      lastUrl.current = url;
      const analysis = analyzeTones(samples, sampleRate, syllables(text));
      onResult({ analysis, url });
    } catch (e) {
      console.error("Could not process the recording", e);
      if (id === session.current) setError("That recording didn't work. Try again.");
    }
    if (id === session.current) setPhase("idle");
  }, [text, onResult]);

  const start = useCallback(async () => {
    const id = ++session.current;
    setError("");
    setLive([]);
    setPhase("waiting");
    gate.current = newGate();
    stopSound();
    const limit = maxSpeechMs(syllables(text).length);
    const onTick = ({ t, rms, f0 }) => {
      if (id !== session.current || gate.current.phase === "done") return;
      gate.current = stepGate(gate.current, { t, rms }, limit);
      const g = gate.current;
      if (g.phase === "speaking") {
        setPhase("speaking");
        setLive((pts) => [...pts, { t: t - g.onset, f0 }]);
      }
      if (g.phase === "waiting") setLive((pts) => (pts.length ? [] : pts));
      if (g.phase === "done") finish(id);
    };
    try {
      const c = await startCapture({ recognize: false, onTick });
      if (id !== session.current) c.cancel();
      else control.current = c;
    } catch (e) {
      if (id !== session.current) return;
      setPhase("idle");
      setError(e.name === "NotAllowedError" ? "I can't hear you: allow the microphone in your browser's address bar." : "Couldn't open the microphone. Check that one is connected.");
    }
  }, [text, finish]);

  const stop = useCallback(() => finish(session.current), [finish]);
  return { phase, live, error, start, stop };
}
