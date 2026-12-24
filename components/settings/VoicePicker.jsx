"use client";
import { useEffect, useState } from "react";
import { listVoices, setVoice, speak, onVoicesChanged } from "../../lib/speech";

const SAMPLE = "你好！我们今天去饭馆吃饭吧。";

/** Choose which installed Mandarin voice this device uses. Saved on this device only. */
export default function VoicePicker({ rate }) {
  const [{ voices, current }, setList] = useState({ voices: [], current: null });

  useEffect(() => {
    const refresh = () => setList(listVoices());
    refresh();
    return onVoicesChanged(refresh);
  }, []);

  const choose = (name) => {
    setVoice(name);
    setList(listVoices());
    speak(SAMPLE, rate);
  };

  if (!voices.length) {
    return <p className="small muted" style={{ margin: 0 }}>No Mandarin voices found in this browser yet.</p>;
  }

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <label>
        Voice{" "}
        <select value={current || ""} onChange={(e) => choose(e.target.value)}>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name}{v.localService ? "" : " (online)"}
            </option>
          ))}
        </select>{" "}
        <button onClick={() => speak(SAMPLE, rate)}>▶ Try it</button>
      </label>
      <p className="small muted" style={{ margin: 0 }}>
        Saved on this device only. On a Mac, voices marked Premium or Enhanced sound most natural. To add one, open
        System Settings → Accessibility → Spoken Content → System voice → Manage Voices → Chinese (China mainland),
        then reload this page.
      </p>
    </div>
  );
}
