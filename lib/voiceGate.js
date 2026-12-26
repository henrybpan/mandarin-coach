// Decides when you've started and finished talking, so one tap is enough.
// Feed it a loudness reading every tick; it returns the next state.
export const GATE = { silenceMs: 800, giveUpMs: 7000, floor: 0.008, overNoise: 3, minSpeechMs: 120 };

export const newGate = () => ({ phase: "waiting", noise: null, startedAt: null, onset: null, lastLoud: null });

export function stepGate(gate, { t, rms }, maxMs = 6000) {
  if (gate.phase === "done") return gate;
  const noise = gate.noise === null ? rms : Math.min(gate.noise * 1.002, rms);
  const loud = rms > Math.max(GATE.floor, noise * GATE.overNoise);
  const startedAt = gate.startedAt ?? t;
  const next = { ...gate, noise, startedAt };
  if (gate.phase === "waiting") {
    if (loud) return { ...next, phase: "speaking", onset: t, lastLoud: t };
    return t - startedAt > GATE.giveUpMs ? { ...next, phase: "done" } : next;
  }
  if (loud) return t - gate.onset > maxMs ? { ...next, phase: "done", lastLoud: t } : { ...next, lastLoud: t };
  if (t - gate.lastLoud < GATE.silenceMs) return next;
  // a click or a bump, not speech: keep waiting
  if (gate.lastLoud - gate.onset < GATE.minSpeechMs) return { ...next, phase: "waiting", onset: null, lastLoud: null };
  return { ...next, phase: "done" };
}
