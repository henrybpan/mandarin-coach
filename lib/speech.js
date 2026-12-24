import { chooseVoice, rankVoices, VOICE_KEY } from "./voices";
// Browser-only audio helpers: microphone capture, Chinese speech recognition, Chinese TTS.

export function speechRecognitionSupported() {
  return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

// Starts recording raw audio and (optionally) Mandarin speech recognition together.
// Returns a controller; call stop() to get { samples, sampleRate, transcript }.
export async function startCapture({ recognize = true, onPartial } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const chunks = [];
  const rec = new MediaRecorder(stream);
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();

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
    async stop() {
      const stopped = new Promise((resolve) => (rec.onstop = resolve));
      rec.stop();
      if (sr) { try { sr.stop(); } catch {} }
      await stopped;
      await Promise.race([recDone, new Promise((r) => setTimeout(r, 1500))]);
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
      const samples = buf.getChannelData(0).slice();
      ctx.close();
      return { samples, sampleRate: buf.sampleRate, transcript: transcript.trim(), url: URL.createObjectURL(blob) };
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
  if (typeof window === "undefined" || !window.speechSynthesis || !text) return Promise.resolve();
  window.speechSynthesis.cancel();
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
