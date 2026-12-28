// Recording -> small WAV the AI can listen to: 16 kHz, mono, only the part where you spoke.
export const RATE = 16_000;
const LEAD_MS = 250; // keep a little before your first sound, or soft consonants get cut
const MAX_SECONDS = 15;

function resample(samples, from) {
  if (from === RATE) return samples;
  const step = from / RATE;
  // average each window so high frequencies don't fold back as noise
  return Float32Array.from({ length: Math.floor(samples.length / step) }, (_, i) => {
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
    let sum = 0;
    for (let k = a; k < b; k++) sum += samples[k];
    return sum / (b - a);
  });
}

export function toWav(samples, sampleRate, { onset = 0 } = {}) {
  const from = Math.max(0, Math.floor(((onset - LEAD_MS) / 1000) * sampleRate));
  const pcm = resample(samples.subarray(from, from + MAX_SECONDS * sampleRate), sampleRate);
  const view = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const word = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); view.setUint32(4, 36 + pcm.length * 2, true); word(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  word(36, "data"); view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((x, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Uint8Array(view.buffer);
}

export function toBase64(bytes) {
  const CHUNK = 0x8000;
  let out = "";
  for (let i = 0; i < bytes.length; i += CHUNK) out += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(out);
}
