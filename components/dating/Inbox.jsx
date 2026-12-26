"use client";
import { CAST, portrait, RIVAL } from "../../lib/dating/cast";
import { datingOf, dueGrudges, openGrudges, pulled } from "../../lib/dating/engine";
import { streakInfo } from "../../lib/game";

// Her latest text, based on how things stand between you.
function lastText(dating, person) {
  const history = dating.people[person.id];
  const due = dueGrudges(dating, person.id);
  const open = openGrudges(dating, person.id);
  const named = (list) => list.find((g) => g.heard)?.heard;
  if (due.length) return { text: named(due) ? `we need to talk about “${named(due)}”` : "say that thing again, but right this time", badge: due.length };
  if (open.length) return { text: named(open) ? `still thinking about “${named(open)}”. talk soon` : "talk soon", badge: 0 };
  if (!history) return { text: "who gave you my number", badge: 1 };
  return { text: history.lastWon ? "friday. don't be late" : "lol sorry my friend needed me", badge: 0 };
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

export default function Inbox({ state, onDate, onMakeup }) {
  const dating = datingOf(state);
  const streak = streakInfo(state.days);
  const [lead, ...rest] = CAST;
  const { text, badge } = lastText(dating, lead);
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
          <p className="lead-msg">{text}{badge > 0 && <span className="badge" aria-label={`${badge} new`}>{badge}</span>}</p>
          <div className="row">
            {due > 0 && <button className="primary big" onClick={() => onMakeup(lead.id)}>Make it up to her</button>}
            <button className={due ? "" : "primary big"} onClick={() => onDate(lead.id)}>{dating.people[lead.id] ? "Take her out again" : "Text her back"}</button>
          </div>
        </div>
      </article>
      {tiers.map((tier) => (
        <section key={tier}>
          <h2>{tier === lead.tier ? "Also in your phone" : tier}</h2>
          <ul>{rest.filter((p) => p.tier === tier).map((p) => <Row key={p.id} person={p} />)}</ul>
        </section>
      ))}
    </div>
  );
}
