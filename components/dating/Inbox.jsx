"use client";
import { CAST, portrait, RIVAL } from "../../lib/dating/cast";
import { datingOf, dueGrudges, pulled } from "../../lib/dating/engine";
import { streakInfo } from "../../lib/game";
import { dueWords, nextNight } from "../../lib/nights/progress";
import { NIGHTS } from "../../lib/nights/story";

// The story so far: each night you've had, the one you're on, and what's locked.
function Story({ dating, tonight, onNight }) {
  return (
    <section>
      <h2>You and Vivian</h2>
      <ol className="story">
        {NIGHTS.map((n, i) => {
          const past = dating.nights[n.id];
          const open = past?.won || n.id === tonight?.id;
          return (
            <li key={n.id} className={past?.won ? "done" : open ? "on" : ""}>
              <button disabled={!open} onClick={() => onNight(n.id)}>
                <span className="story-n" aria-hidden="true">{past?.won ? "✓" : i + 1}</span>
                <span><b>{n.title}</b><br /><span className="small muted">{open ? n.can : "Finish the night before first"}</span></span>
                {past?.think && <span className="small muted">{past.think}s to answer</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Row({ person }) {
  return (
    <li className="text-row locked">
      <img src={portrait(person)} alt="" width="56" height="56" />
      <span><b>{person.name}</b> <span className="zh muted">{person.zh}</span><br /><span className="small muted">{person.line}</span></span>
      <span className="small muted">Coming soon</span>
    </li>
  );
}

export default function Inbox({ state, onNight, onDate, onMakeup }) {
  const dating = datingOf(state);
  const streak = streakInfo(state.days);
  const [lead, ...rest] = CAST;
  const last = NIGHTS[NIGHTS.length - 1];
  const tonight = nextNight(dating);
  const forgetting = dueWords(dating, last.id);
  // story finished: go again on the night whose words are fading, or the last one
  const replay = NIGHTS.find((n) => n.words.some((w) => forgetting.includes(w.zh))) || last;
  const night = tonight || replay;
  const due = dueGrudges(dating, lead.id).length;
  const tiers = [...new Set(rest.map((p) => p.tier))];
  return (
    <div className="inbox">
      <div className="purse"><span><b>{pulled(dating)}/{CAST.length}</b> dumplings pulled</span><span><b>{streak.current}</b>-day streak</span></div>
      <p className="pitch">{RIVAL.name} is {RIVAL.height} with a {RIVAL.job}. <b>You speak Chinese.</b></p>
      <article className="lead">
        <img src={portrait(lead, dating.people[lead.id]?.lastWon ? "charmed" : null)} alt="Vivian, holding a boba tea in Chinatown at night" width="768" height="768" />
        <div className="lead-text">
          <h1>{lead.name} <span className="zh">{lead.zh}</span></h1>
          <p className="lead-msg">{tonight ? night.blurb : "Friday. Don't be late."}</p>
          <div className="row">
            <button className="primary big" onClick={() => onNight(night.id)}>{!tonight ? "Take her out again" : night === NIGHTS[0] ? "Talk to her" : "See her again"}</button>
            {forgetting.length > 0 && <span className="small">{forgetting.length} {forgetting.length === 1 ? "word is" : "words are"} fading</span>}
          </div>
        </div>
      </article>
      <Story dating={dating} tonight={tonight} onNight={onNight} />
      <section className="traps">
        <h2>Tone traps</h2>
        <p className="muted">The scripted date where one wrong tone turns “sugar” into “soup”. Good for tones, not for talking.</p>
        <div className="row">
          <button onClick={() => onDate(lead.id)}>Play the traps</button>
          {due > 0 && <button onClick={() => onMakeup(lead.id)}>Redo {due} you missed</button>}
        </div>
      </section>
      {tiers.map((tier) => (
        <section key={tier}>
          <h2>{tier === lead.tier ? "Also in your phone" : tier}</h2>
          <ul>{rest.filter((p) => p.tier === tier).map((p) => <Row key={p.id} person={p} />)}</ul>
        </section>
      ))}
    </div>
  );
}
