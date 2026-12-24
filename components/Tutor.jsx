"use client";
import { useEffect, useRef, useState } from "react";
import { speak, speechRecognitionSupported } from "../lib/speech";
import { addCard, bumpDay } from "../lib/store";
import { addXp, patchGame, XP, isCleanTurn, sceneProgress } from "../lib/game";
import RecordButton from "./RecordButton";
import PitchPlot, { ToneSummary } from "./PitchPlot";

export const TOPICS = [
  "Greetings and introducing yourself",
  "Talking with grandparents about family",
  "Ordering food at a restaurant",
  "Asking for directions and taking a taxi",
  "Shopping and bargaining",
  "Your day at school and work",
  "Weekend plans and hobbies",
  "Free conversation",
];

function TutorBubble({ m, rate }) {
  const [showPy, setShowPy] = useState(true);
  const [showEn, setShowEn] = useState(false);
  return (
    <div className="card" style={{ borderTopLeftRadius: 4, maxWidth: 640 }}>
      <div className="zh" style={{ fontSize: 26, lineHeight: 1.4 }}>{m.reply}</div>
      {showPy && <div className="muted">{m.reply_pinyin}</div>}
      {showEn && <div style={{ marginTop: 4 }}>{m.reply_english}</div>}
      <div className="row small" style={{ marginTop: 8 }}>
        <button onClick={() => speak(m.reply, rate)}>▶ Replay</button>
        <button onClick={() => speak(m.reply, 0.6)}>Slow</button>
        <button onClick={() => setShowPy(!showPy)}>{showPy ? "Hide" : "Show"} pinyin</button>
        <button onClick={() => setShowEn(!showEn)}>{showEn ? "Hide" : "Show"} English</button>
      </div>
    </div>
  );
}

function Feedback({ f, cardsAdded, rate }) {
  if (!f) return null;
  const has = f.praise || f.tone_notes?.length || f.corrections?.length || f.natural_version;
  if (!has && !f.understood_as) return null;
  return (
    <div style={{ borderLeft: "3px solid var(--red)", padding: "6px 0 6px 14px", margin: "8px 0 0" }} className="small">
      {f.understood_as && <div className="muted">You said: “{f.understood_as}”</div>}
      {f.praise && <div className="ok">{f.praise}</div>}
      {f.tone_notes?.map((t, i) => <div key={i}>🎵 {t}</div>)}
      {f.corrections?.map((c, i) => (
        <div key={i} style={{ marginTop: 4 }}>
          <span className="wrong zh" style={{ textDecoration: "line-through" }}>{c.you_said}</span> → <b className="zh">{c.better}</b> <span className="muted">{c.pinyin}</span>
          {c.why && <div className="muted">{c.why}</div>}
        </div>
      ))}
      {f.natural_version?.hanzi && (
        <div style={{ marginTop: 6 }}>
          More natural: <b className="zh">{f.natural_version.hanzi}</b> <span className="muted">{f.natural_version.pinyin}</span>{" "}
          <button style={{ minHeight: 32, padding: "2px 10px" }} onClick={() => speak(f.natural_version.hanzi, rate)}>▶</button>
          <div className="muted">{f.natural_version.english}</div>
        </div>
      )}
      {cardsAdded?.length > 0 && <div className="muted" style={{ marginTop: 4 }}>Added to flashcards: <span className="zh">{cardsAdded.join("、")}</span></div>}
    </div>
  );
}

function SceneBar({ progress, topic }) {
  if (topic === "Free conversation") return null;
  return (
    <div style={{ marginBottom: 14 }} className="small">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="muted">Scene mastery: {progress.done ? <b className="ok">ready for real life ✓</b> : `${progress.n} / ${progress.goal} good replies`}</span>
        <span className="muted">Replies with at most one correction count</span>
      </div>
      <div className="bar" style={{ marginTop: 4 }}><span style={{ width: `${progress.pct}%`, background: progress.done ? "var(--jade)" : "var(--red)" }} /></div>
    </div>
  );
}

export default function Tutor({ state, update, refMid, onVoice, initialTopic }) {
  const chat = state.chat || { topic: TOPICS[0], messages: [], started: 0 };
  const [topic, setTopic] = useState(initialTopic || chat.topic);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);
  const rate = state.settings.speechRate;
  const minutes = chat.started ? Math.floor((Date.now() - chat.started) / 60000) : 0;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat.messages.length, busy]);

  const setChat = (fn) => update((s) => ({ ...s, chat: fn(s.chat || chat) }));

  async function send({ start = false, said = "", analysis = null, audioUrl = null }) {
    setBusy(true);
    setError("");
    const base = start ? { topic, messages: [], started: Date.now() } : chat;
    // drop the per-frame pitch data before saving so stored chats stay small
    const stored = analysis?.ok ? { ok: true, results: analysis.results, uttMid: analysis.uttMid } : null;
    const userMsg = start ? null : { role: "user", text: said, analysis: stored, audioUrl };
    const msgs = userMsg ? [...base.messages, userMsg] : base.messages;
    update((s) => ({ ...s, chat: { ...base, messages: msgs } }));

    const history = base.messages.slice(-16).map((m) =>
      m.role === "user" ? { role: "user", content: `Henry said: "${m.text}"` } : { role: "assistant", content: JSON.stringify({ reply: m.reply, reply_pinyin: m.reply_pinyin }) }
    );
    // the API expects the conversation to start with a user turn
    if (history[0]?.role === "assistant") history.unshift({ role: "user", content: `(Start the conversation about "${base.topic}".)` });

    const toneReport = analysis?.ok ? analysis.results.map(({ char, mark, tone, detected, verdict }) => ({ char, mark, tone, detected, verdict })) : [];
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-passcode": state.settings.tutorPasscode || "" },
        body: JSON.stringify({ history, text: said, toneReport, level: state.settings.level, topic: base.topic, start }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tutor error");
      const added = [];
      update((s) => {
        let next = s;
        for (const c of data.new_cards || []) {
          const before = Object.keys(next.cards).length;
          next = addCard(next, { ...c, source: "Tutor" });
          if (Object.keys(next.cards).length > before) added.push(c.hanzi);
        }
        const messages = [...msgs];
        if (userMsg) messages[messages.length - 1] = { ...userMsg, feedback: data.feedback, cardsAdded: added };
        messages.push({ role: "assistant", reply: data.reply, reply_pinyin: data.reply_pinyin, reply_english: data.reply_english });
        next = { ...next, chat: { ...base, messages } };
        if (start) return next;
        const natural = !data.feedback?.natural_version?.hanzi && !(data.feedback?.corrections?.length);
        const toneRight = analysis?.ok ? analysis.results.filter((r) => r.tone !== 0 && r.verdict === "ok").length : 0;
        const clean = isCleanTurn(data.feedback);
        next = patchGame(next, (g) => ({
          naturalSentences: g.naturalSentences + (natural ? 1 : 0),
          sceneTurns: clean ? { ...g.sceneTurns, [base.topic]: (g.sceneTurns[base.topic] || 0) + 1 } : g.sceneTurns,
        }));
        return addXp(bumpDay(next, "tutorTurns"), XP.tutorTurn({ natural, toneRight }));
      });
      speak(data.reply, rate);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  function onSpoken({ transcript, analysis, audioUrl }) {
    if (analysis?.ok) onVoice?.(analysis.uttMid);
    if (!transcript) {
      setError("I didn't catch any words. Try again, a little slower and closer to the mic.");
      return;
    }
    send({ said: transcript, analysis, audioUrl });
  }

  function onType(e) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    send({ said: text.trim() });
    setText("");
  }

  return (
    <div>
      <div className="row" style={{ marginBottom: 14 }}>
        <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Conversation topic" style={{ flex: "1 1 240px" }}>
          {TOPICS.map((t) => <option key={t}>{t}</option>)}
        </select>
        <button className="primary" onClick={() => send({ start: true })} disabled={busy}>{chat.messages.length ? "New conversation" : "Start conversation"}</button>
        {chat.started > 0 && <span className="small muted">{minutes} min · aim for 15</span>}
      </div>
      <SceneBar progress={sceneProgress(state.game?.sceneTurns, chat.messages.length ? chat.topic : topic)} topic={chat.messages.length ? chat.topic : topic} />

      {!chat.messages.length && !busy && (
        <div className="card muted">
          Pick a topic and start. Lǎoshī speaks first. Tap <b>Speak</b>, answer out loud, then tap <b>Stop</b>. You'll get a reply plus feedback on your tones, grammar and word choice.
          Stuck? Type in English: “how do I say …”.
          {!speechRecognitionSupported() && <p className="unsure">This browser has no Chinese speech recognition. Use Chrome for spoken answers; typing still works.</p>}
        </div>
      )}

      <div style={{ display: "grid", gap: 14 }}>
        {chat.messages.map((m, i) =>
          m.role === "assistant" ? (
            <TutorBubble key={i} m={m} rate={rate} />
          ) : (
            <div key={i} style={{ justifySelf: "end", maxWidth: 640, width: "100%" }}>
              <div className="card" style={{ borderTopRightRadius: 4, background: "var(--bg)" }}>
                <div className="zh" style={{ fontSize: 22 }}>{m.text}</div>
                {m.analysis && (
                  <details>
                    <summary className="small muted" style={{ cursor: "pointer" }}>Tone check</summary>
                    <PitchPlot analysis={m.analysis} height={170} />
                  </details>
                )}
                {m.analysis && <ToneSummary analysis={m.analysis} />}
                <Feedback f={m.feedback} cardsAdded={m.cardsAdded} rate={rate} />
              </div>
            </div>
          )
        )}
        {busy && <p className="muted">Lǎoshī is thinking…</p>}
        {error && <p className="wrong">{error}</p>}
        <div ref={endRef} />
      </div>

      {chat.messages.length > 0 && (
        <div className="card" style={{ position: "sticky", bottom: 12, marginTop: 16, boxShadow: "0 6px 24px rgba(0,0,0,.08)" }}>
          <div className="row">
            <RecordButton label="Speak" refMid={refMid} onResult={onSpoken} disabled={busy} />
            <form onSubmit={onType} className="row" style={{ flex: "1 1 260px" }}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="…or type (汉字, pinyin or English)" style={{ flex: 1 }} aria-label="Type your answer" />
              <button type="submit" disabled={busy || !text.trim()}>Send</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
