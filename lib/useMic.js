"use client";
// One tap to talk: starts recording, streams your pitch while you speak, and stops by itself.
import { useCallback, useEffect, useRef, useState } from "react";
import { startCapture, stopSound } from "./speech";
import { newGate, stepGate } from "./voiceGate";

/** onAudio({ samples, sampleRate, url, spoke, onset }): onset is when you started, in ms after the mic opened. */
export function useMic({ maxMs, silenceMs, giveUpMs, onAudio }) {
  const [phase, setPhase] = useState("idle"); // idle | waiting | speaking | working
  const [live, setLive] = useState([]);
  const [error, setError] = useState("");
  const control = useRef(null);
  const gate = useRef(null);
  const lastUrl = useRef(null); // only the latest recording can be replayed
  const report = useRef(onAudio); // things may have moved on since the mic opened
  report.current = onAudio;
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
      const { onset } = gate.current;
      await report.current({ samples, sampleRate, url, spoke: onset !== null, onset });
    } catch (e) {
      console.error("Could not process the recording", e);
      if (id === session.current) setError("That recording didn't work. Try again.");
    }
    if (id === session.current) setPhase("idle");
  }, []);

  /** Close the mic and forget what it heard. */
  const cancel = useCallback(() => {
    session.current += 1;
    control.current?.cancel();
    control.current = null;
    setPhase("idle");
    setLive([]);
  }, []);

  const start = useCallback(async () => {
    cancel();
    const id = ++session.current;
    setError("");
    setLive([]);
    setPhase("waiting");
    gate.current = newGate();
    stopSound();
    const onTick = ({ t, rms, f0 }) => {
      if (id !== session.current || gate.current.phase === "done") return;
      gate.current = stepGate(gate.current, { t, rms }, maxMs, { silenceMs, giveUpMs });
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
  }, [maxMs, silenceMs, giveUpMs, finish, cancel]);

  const stop = useCallback(() => finish(session.current), [finish]);
  return { phase, live, error, start, stop, cancel };
}
