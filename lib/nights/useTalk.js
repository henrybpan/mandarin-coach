"use client";
// One live conversation: she speaks, the mic opens, you answer in your own words, she reacts.
import { useCallback, useEffect, useRef, useState } from "react";
import { moveThreat } from "../dating/engine";
import { hasChinese } from "./vocab";
import { MAX_TURNS, outcomeOf } from "./progress";
import { useMic } from "../useMic";
import { toBase64, toWav } from "../wav";

export function useTalk({ night, place, goals, review, twist, threat, ask, voice, handsFree, stay, maxTurns = MAX_TURNS }) {
  const [history, setHistory] = useState([]);
  const [her, setHer] = useState(null);
  const [turns, setTurns] = useState([]);
  const [reached, setReached] = useState([]);
  const [step, setStep] = useState(0);
  const [helped, setHelped] = useState(false);
  const [error, setError] = useState("");
  const [talking, setTalking] = useState(false);
  const [thinking, setThinking] = useState(false); // waiting for her answer
  const asking = useRef(false);
  const readyAt = useRef(0); // when it became your turn
  const micAt = useRef(0);
  const alive = useRef(true);
  const mic = useRef(null);

  const gone = step >= threat.limit;
  const won = goals.every((g) => reached.includes(g.id));
  const heardSoFar = turns.filter((t) => t.heard).length;
  const over = gone || (won && !stay) || heardSoFar >= maxTurns;

  const hear = useCallback(async (line, listen) => {
    setTalking(true);
    await voice(line);
    if (!alive.current) return;
    setTalking(false);
    readyAt.current = performance.now();
    if (listen) mic.current?.start();
  }, [voice]);

  const send = useCallback(async (spoken, think = 0) => {
    if (asking.current || over) return; // one thing at a time
    asking.current = true;
    setThinking(true);
    setError("");
    const before = her;
    const again = Boolean(before && before.understood !== "yes" && !before.teach);
    try {
      const r = await ask({
        mode: "talk", night, place, history, review, twist, reached, again,
        turnsLeft: maxTurns - turns.length, ...spoken,
      });
      if (!r || !alive.current) return;
      const now = [...new Set([...reached, ...r.goals])];
      const wantsWord = Boolean(r.teach) && !hasChinese(r.heard);
      const move = wantsWord || !r.heard ? { outcome: "ask" } : outcomeOf({ understood: r.understood, helped, again });
      const nextStep = spoken ? moveThreat(step, move, threat) : 0;
      if (spoken) setTurns((t) => [...t, { heard: r.heard, understood: r.understood, better: r.better, helped, think }]);
      setHistory((h) => [...h, ...(spoken ? [{ who: "him", text: r.heard || "(nothing clear)", ok: r.understood !== "no" }] : []), { who: "her", text: r.say.zh }].slice(-30));
      setReached(now);
      setStep(nextStep);
      setHer(r);
      setHelped(false);
      const ending = nextStep >= threat.limit || heardSoFar + (r.heard ? 1 : 0) >= maxTurns || (!stay && goals.every((g) => now.includes(g.id)));
      hear(nextStep >= threat.limit ? threat.leaving.zh : r.say.zh, handsFree && Boolean(spoken?.audio) && !ending);
    } catch (e) {
      if (alive.current) setError(e.message);
    } finally {
      asking.current = false;
      if (alive.current) setThinking(false);
    }
  }, [her, ask, night, place, history, review, twist, reached, maxTurns, turns.length, helped, step, threat, goals, hear, handsFree, stay, over, heardSoFar]);

  const onAudio = useCallback(async ({ samples, sampleRate, spoke, onset }) => {
    if (!spoke) return; // still thinking: the button comes back
    const think = Math.max(0, micAt.current - readyAt.current + onset);
    await send({ audio: toBase64(toWav(samples, sampleRate, { onset })) }, think);
  }, [send]);
  const raw = useMic({ maxMs: 12_000, silenceMs: 1400, giveUpMs: 15_000, onAudio });
  const start = () => { micAt.current = performance.now(); setTalking(false); raw.start(); };
  mic.current = { ...raw, start };

  const opened = useRef(false);
  useEffect(() => {
    alive.current = true;
    if (!opened.current) { opened.current = true; send(null); }
    return () => { alive.current = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    her, turns, reached, step, gone, won, over, error, talking, thinking, helped, mic: mic.current,
    help: () => setHelped(true), type: (said) => { raw.cancel(); send({ said }); }, retry: () => send(null),
  };
}
