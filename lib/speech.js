import { chooseVoice, rankVoices, VOICE_KEY } from "./voices.js";
import { livePitch } from "./tone/track.js";
// Browser-only audio helpers: microphone capture, Chinese speech recognition, Chinese TTS.

export function speechRecognitionSupported() {
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

const TICK_MS = 25;
const STALLED_MS = 8000;

// Only one thing makes sound at a time, and nothing does while the mic is open.
let micsOpen = 0;
let player = null;
let soundId = 0;

export function stopSound() {
  soundId += 1;
  player?.pause();
  player = null;
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}

// Reports loudness and pitch about 40 times a second while the mic is open. Returns a function that stops it.
function watchMic(stream, onTick) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  ctx.createMediaStreamSource(stream).connect(analyser);
  ctx.resume?.();
  const buffer = new Float32Array(analyser.fftSize);
  const began = performance.now();
  const timer = setInterval(() => {
    const t = performance.now() - began;
    if (ctx.state !== "running") {
      ctx.resume?.();
      if (t > STALLED_MS) onTick({ t, rms: 0, f0: 0 }); // still blocked: let the listener give up
      return;
    }
    analyser.getFloatTimeDomainData(buffer);
    const rms = Math.sqrt(buffer.reduce((s, x) => s + x * x, 0) / buffer.length);
    onTick({ t, rms, f0: rms > 0.004 ? livePitch(buffer, ctx.sampleRate) : 0 });
  }, TICK_MS);
  return () => { clearInterval(timer); ctx.close().catch(() => {}); };
}

// Starts recording raw audio and (optionally) Mandarin speech recognition together.
// Returns a controller; call stop() to get { samples, sampleRate, transcript }, or cancel() to drop it.
// onTick({ t, rms, f0 }) reports loudness and pitch live.
export async function startCapture({ recognize = true, onPartial, onTick } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  stopSound();
  micsOpen += 1;
  let unwatch = () => {};
  let open = true;
  const release = () => {
    if (!open) return;
    open = false;
    micsOpen -= 1;
    unwatch();
    stream.getTracks().forEach((t) => t.stop());
  };
  const chunks = [];
  let rec;
  try {
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.start();
    if (onTick) unwatch = watchMic(stream, onTick);
  } catch (e) {
    release();
    throw e;
  }

  let transcript = "";
  let sr = null;
  let recDone = Promise.resolve();
  if (recognize && speechRecognitionSupported()) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    sr = new SR();
    sr.lang = "zh-CN";
    sr.interimResults = true;
    sr.continuous = true;
    let finals = "";
    sr.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finals += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      transcript = finals + interim;
      onPartial?.(transcript);
    };
    recDone = new Promise((resolve) => { sr.onend = resolve; sr.onerror = resolve; });
    try { sr.start(); } catch { /* already running */ }
  }

  return {
    cancel() {
      if (rec.state !== "inactive") rec.stop();
      if (sr) { try { sr.abort(); } catch { /* not started */ } }
      release();
    },
    async stop() {
      unwatch();
      const stopped = new Promise((resolve) => (rec.onstop = resolve));
      if (rec.state === "inactive") rec.onstop(); // the mic was unplugged mid-recording
      else rec.stop();
      if (sr) { try { sr.stop(); } catch {} }
      await stopped;
      await Promise.race([recDone, new Promise((r) => setTimeout(r, 1500))]);
      release();
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      try {
        const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
        const samples = buf.getChannelData(0).slice();
        return { samples, sampleRate: buf.sampleRate, transcript: transcript.trim(), url: URL.createObjectURL(blob) };
      } finally {
        ctx.close();
      }
    },
  };
}

let voiceCache = null;
function chineseVoice() {
  if (voiceCache) return voiceCache;
  const voices = window.speechSynthesis?.getVoices() || [];
  voiceCache = chooseVoice(voices, localStorage.getItem(VOICE_KEY));
  return voiceCache;
}

/** Mandarin voices this browser offers, best first, plus the one in use. */
export function listVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return { voices: [], current: null };
  const voices = rankVoices(window.speechSynthesis.getVoices());
  return { voices, current: chineseVoice()?.name || null };
}

export function setVoice(name) {
  try {
    if (name) localStorage.setItem(VOICE_KEY, name);
    else localStorage.removeItem(VOICE_KEY);
  } catch (e) {
    console.error("Could not save voice choice", e);
  }
  voiceCache = null;
}

/** Calls fn whenever the browser's voice list changes (Chrome loads it late). */
export function onVoicesChanged(fn) {
  if (typeof window === "undefined" || !window.speechSynthesis) return () => {};
  const handler = () => { voiceCache = null; fn(); };
  window.speechSynthesis.addEventListener("voiceschanged", handler);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", handler);
}

export function speak(text, rate = 0.85) {
  if (typeof window === "undefined" || !window.speechSynthesis || !text || micsOpen) return Promise.resolve();
  stopSound();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN";
    u.rate = rate;
    const v = chineseVoice();
    if (v) u.voice = v;
    u.onend = resolve;
    u.onerror = resolve;
    window.speechSynthesis.speak(u);
  });
}

if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.addEventListener("voiceschanged", () => { voiceCache = null; });
}

/** Plays a recording and resolves when it ends. Resolves false if it couldn't play. */
export function playRecording(url) {
  if (!url || micsOpen) return Promise.resolve();
  stopSound();
  return new Promise((resolve) => {
    const a = new Audio(url);
    player = a;
    a.onended = () => resolve(true);
    a.onpause = () => resolve(true);
    a.onerror = () => resolve(false);
    a.play().catch(() => resolve(false));
  });
}

/** Your recording, then the right version, unless something else starts or the mic opens in between. */
export async function playThenSpeak(url, text, rate) {
  const playing = playRecording(url);
  const id = soundId;
  await playing;
  if (id === soundId) await speak(text, rate);
}
