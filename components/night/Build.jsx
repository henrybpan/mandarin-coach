"use client";
import { useCallback, useState } from "react";
import { useMic } from "../../lib/useMic";
import { toBase64, toWav } from "../../lib/wav";
import { MicButton, Say, TypeInstead } from "./parts";

const SHOW_ANSWER_AT = 2; // misses before you're shown the whole thing

/** You get a situation, not a line. Hints come one at a time, and only if you want or need them. */
export default function Build({ tasks: first, night, title, image, ask, voice, onDone }) {
  const [tasks, setTasks] = useState(first);
  const [at, setAt] = useState(0);
  const [misses, setMisses] = useState(0);
  const [hint, setHint] = useState(false);
  const [last, setLast] = useState(null);
  const [error, setError] = useState("");
  const [turns, setTurns] = useState([]);
  const task = tasks[at];
  const shown = misses >= SHOW_ANSWER_AT;

  const check = useCallback(async (spoken) => {
    setError("");
    try {
      const r = await ask({ mode: "check", night, build: task.build, fix: task.fix, ...spoken });
      if (!r) return;
      setLast(r);
      setTurns((t) => [...t, { heard: r.heard, understood: r.ok ? "yes" : "no", helped: hint || shown }]);
      if (r.ok) voice(task.say.replace("…", ""));
      else {
        setMisses((n) => n + 1);
        if (misses + 1 >= SHOW_ANSWER_AT) voice(task.say.replace("…", ""), "slow");
      }
    } catch (e) {
      setError(e.message);
    }
  }, [ask, night, task, hint, shown, misses, voice]);

  const onAudio = useCallback(async ({ samples, sampleRate, spoke, onset }) => {
    if (!spoke) { setError("Didn't hear anything. Tap and try again."); return; }
    await check({ audio: toBase64(toWav(samples, sampleRate, { onset })) });
  }, [check]);
  const mic = useMic({ maxMs: 9000, silenceMs: 1300, giveUpMs: 12000, onAudio });

  const next = () => {
    // needed help? it comes round once more at the end, without it
    const more = (hint || misses) && !task.retry ? [...tasks, { ...task, key: `${task.key}-again`, retry: true }] : tasks;
    if (at + 1 >= more.length) { onDone(turns); return; }
    setTasks(more);
    setAt(at + 1);
    setMisses(0);
    setHint(false);
    setLast(null);
    setError("");
  };

  return (
    <section className="stage">
      {image && <img className="stage-img" src={image.src} alt={image.alt} />}
      <p className="small muted">{title} · {at + 1} of {tasks.length}</p>
      <h1 className="ask">{task.ask}</h1>
      <div className="feedback" role="status">
        {last && <p>I heard: <b>{last.heard || "nothing in Chinese"}</b></p>}
        {last && !last.ok && last.note && <p className="cue">{last.note}</p>}
        {(shown || last?.ok) && <button className="answer" onClick={() => voice(task.say.replace("…", ""), "slow")}><Say zh={task.say} /><span className="small muted">{last?.ok ? "Yep. Tap to hear hers" : "Say it with her, then try again"}</span></button>}
        {!shown && !last?.ok && (hint || misses > 0) && task.frame && <p className="frame">{task.frame}</p>}
        {(error || mic.error) && <p className="wrong" role="alert">{error || mic.error}</p>}
      </div>
      <div className="speak-actions">
        {last?.ok
          ? <button className="primary big" onClick={next} autoFocus>{at + 1 >= tasks.length && !((hint || misses) && !task.retry) ? "Done" : "Next"}</button>
          : <MicButton mic={mic} idle={last ? "Try again" : "Say it from memory"} working="Listening back" />}
        {!last?.ok && !hint && !misses && task.frame && <button onClick={() => setHint(true)}>Hint</button>}
        {!last?.ok && shown && <button onClick={next}>Skip</button>}
      </div>
      {!last?.ok && mic.phase === "idle" && <TypeInstead onSend={(said) => check({ said })} />}
    </section>
  );
}
