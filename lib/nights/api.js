"use client";
// Browser side: talking to her, and hearing her.
import { playRecording, speak, stopSound } from "../speech";

export class Locked extends Error {}

const headers = (passcode) => ({ "Content-Type": "application/json", "x-passcode": passcode || "" });

export async function askHer(body, passcode) {
  let res;
  try {
    res = await fetch("/api/date", { method: "POST", headers: headers(passcode), body: JSON.stringify(body) });
  } catch {
    throw new Error("You're offline. She needs the internet to answer.");
  }
  if (res.status === 401) throw new Locked("passcode");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

const CACHE = "her-voice-v1";
const REST_MS = 5 * 60_000;
const ready = new Map(); // text -> Promise<blob url | null>
let restUntil = 0;

async function fetchVoice(text, pace, passcode) {
  if (Date.now() < restUntil) return null;
  const key = `/her-voice?pace=${pace}&text=${encodeURIComponent(text)}`;
  const store = typeof caches === "undefined" ? null : await caches.open(CACHE).catch(() => null);
  const saved = await store?.match(key);
  if (saved) return URL.createObjectURL(await saved.blob());
  const res = await fetch("/api/voice", { method: "POST", headers: headers(passcode), body: JSON.stringify({ text, pace }) }).catch(() => null);
  if (res && [400, 401, 429].includes(res.status)) return null; // only this line, not her voice
  if (!res?.ok) {
    restUntil = Date.now() + REST_MS; // use the browser's voice for a while instead of waiting on every line
    return null;
  }
  await store?.put(key, res.clone()).catch(() => {}); // a full disk only means it's fetched again
  return URL.createObjectURL(await res.blob());
}

/** Load a line ahead of time. */
export function prepare(text, { pace = "talk", passcode } = {}) {
  const id = `${pace}|${text}`;
  if (!ready.has(id)) {
    const loading = fetchVoice(text, pace, passcode).catch(() => null);
    ready.set(id, loading);
    loading.then((url) => { if (!url) ready.delete(id); });
  }
  return ready.get(id);
}

let turn = 0;
/** Says a line in her voice, or the browser's if hers isn't available. Resolves when she's done or was cut off. */
export async function sayIt(text, { pace = "talk", passcode, rate = 0.85 } = {}) {
  const mine = ++turn;
  stopSound();
  const url = await prepare(text, { pace, passcode });
  if (mine !== turn) return;
  const played = url ? await playRecording(url) : false;
  if (played !== false || mine !== turn) return;
  // some browsers never report that their voice has finished, so don't wait forever
  await Promise.race([speak(text, rate), new Promise((done) => { setTimeout(done, 1500 + (text.length * 220) / rate); })]);
}
export function hush() {
  turn += 1;
  stopSound();
}
/** False once her real voice has been refused, so the screen can say so. */
export const hasHerVoice = () => Date.now() >= restUntil;
