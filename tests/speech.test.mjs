import test from "node:test";
import assert from "node:assert/strict";

// Minimal browser: enough to check who is allowed to make sound, and that the mic is let go.
const spoken = [];
const players = [];
let track;
const synth = { cancel() {}, getVoices: () => [], addEventListener() {}, speak: (u) => { spoken.push(u.text); u.onend(); } };
class FakeRecorder {
  static broken = false;
  constructor() { if (FakeRecorder.broken) throw new Error("no recorder"); this.state = "inactive"; }
  start() { this.state = "recording"; }
  stop() { this.state = "inactive"; this.onstop?.(); }
}
Object.assign(globalThis, {
  window: { speechSynthesis: synth },
  localStorage: { getItem: () => null },
  SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  MediaRecorder: FakeRecorder,
  Audio: class {
    constructor() { players.push(this); }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; this.onpause?.(); }
  },
});
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: { mediaDevices: { getUserMedia: async () => { track = { stopped: false, stop() { this.stopped = true; } }; return { getTracks: () => [track] }; } } },
});
const { playThenSpeak, speak, startCapture } = await import("../lib/speech.js");

test("opening the mic silences playback, and nothing speaks into it", async () => {
  const replay = playThenSpeak("blob:me", "糖", 1);
  const mic = await startCapture({ recognize: false });
  await replay;
  assert.ok(players[0].paused);
  await speak("汤");
  assert.deepEqual(spoken, []);
  mic.cancel();
  assert.ok(track.stopped);
  await speak("汤");
  assert.deepEqual(spoken, ["汤"]);
});

test("a replay left alone ends with the right version", async () => {
  const replay = playThenSpeak("blob:me", "糖", 1);
  players.at(-1).onended();
  await replay;
  assert.equal(spoken.at(-1), "糖");
});

test("a recorder that fails to start still lets go of the mic", async () => {
  FakeRecorder.broken = true;
  await assert.rejects(startCapture({ recognize: false }));
  FakeRecorder.broken = false;
  assert.ok(track.stopped);
  await speak("好");
  assert.equal(spoken.at(-1), "好");
});
