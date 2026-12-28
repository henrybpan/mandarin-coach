"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BOTTLE, personById, RIVAL, SCENES } from "../../lib/dating/cast";
import { datingOf, pulled, settleDate } from "../../lib/dating/engine";
import { addXp } from "../../lib/game";
import { bumpDay } from "../../lib/store";
import { askHer, hush, Locked, prepare, sayIt } from "../../lib/nights/api";
import { dueWords, fixesFrom, quickest, settleNight } from "../../lib/nights/progress";
import { buildTasks, fixTasks } from "../../lib/nights/steps";
import { nightById, NIGHTS, TABLE, wordByZh, wordsFor } from "../../lib/nights/story";
import Build from "./Build";
import { LostHer, Pulled } from "./End";
import Meet from "./Meet";
import { PasscodeGate } from "./parts";
import Talk from "./Talk";

const XP = { understood: 8, own: 4 }; // own: said without any help
const ROUNDS = [["meet", "Listen"], ["build", "From memory"], ["talk", "The date"]];

const logTurns = (state, turns) => {
  const good = turns.filter((t) => t.understood === "yes");
  const counted = turns.reduce((s) => bumpDay(s, "tutorTurns"), state);
  return good.length ? addXp(counted, good.reduce((n, t) => n + XP.understood + (t.helped ? 0 : XP.own), 0)) : counted;
};

function Rounds({ stage, onSkip, onLeave }) {
  const at = ROUNDS.findIndex(([k]) => k === stage);
  return (
    <header className="rounds">
      <button className="quiet" onClick={onLeave}>Leave</button>
      <ol>{ROUNDS.map(([k, name], i) => <li key={k} className={i === at ? "on" : i < at ? "done" : ""} aria-current={i === at ? "step" : undefined}>{name}</li>)}</ol>
      <button className="quiet" onClick={onSkip}>Skip</button>
    </header>
  );
}

/**
 * One night: hear the words, say things from memory, then talk to her for real, then again faster.
 * Losing goes through the Cluely table (one shot) and soondubu (fix what you got wrong).
 */
export default function Night({ id, state, update, refMid, onVoice, onClose }) {
  const night = nightById(id);
  const person = personById("vivian");
  const dating = datingOf(state);
  const { speechRate: rate, tutorPasscode: passcode } = state.settings;
  const [stage, setStage] = useState({ name: "meet" });
  const [due] = useState(() => dueWords(dating, id));
  const [twist] = useState(() => Math.floor(Math.random() * night.twists.length));
  const [warmup, setWarmup] = useState([]); // what you said in the memory round
  const [locked, setLocked] = useState(null); // null | "ask" | "wrong"
  const latest = useRef(passcode);
  latest.current = passcode;
  const go = (next) => { hush(); setStage(next); window.scrollTo(0, 0); };
  useEffect(() => hush, []);

  const voice = useCallback((text, pace = "talk") => sayIt(text, { pace, passcode: latest.current, rate: pace === "slow" ? Math.min(rate, 0.7) : rate }), [rate]);
  const load = useCallback((text, pace) => { prepare(text, { pace, passcode: latest.current }); }, []);
  const ask = useCallback(async (body) => {
    try {
      return await askHer(body, latest.current);
    } catch (e) {
      if (!(e instanceof Locked)) throw e;
      setLocked(latest.current ? "wrong" : "ask");
      throw new Error("Enter the passcode, then try again.");
    }
  }, []);

  const unlock = (code) => { update((s) => ({ ...s, settings: { ...s.settings, tutorPasscode: code } })); setLocked(null); };

  // Everything you said counts, also when you leave halfway.
  function save(result) {
    const { fast, first } = stage;
    const turns = [...warmup, ...(first?.turns || []), ...result.turns];
    const finale = result.won && id === NIGHTS[NIGHTS.length - 1].id && !dating.nights[id]?.won;
    const settle = (d) => {
      const after = settleNight(d, { night: id, turns, won: result.won, think: result.think });
      return finale ? settleDate(after, { person: person.id, plays: [], interest: 100, finished: true }).dating : after;
    };
    // the faster run is practice: it earns XP and can beat your time, but doesn't reschedule words twice in a night
    const next = (d) => (fast ? { ...d, nights: { ...d.nights, [id]: { ...d.nights[id], think: quickest(d.nights[id]?.think, result.think) } } } : settle(d));
    if (result.turns.length) update((s) => logTurns({ ...s, dating: next(datingOf(s)) }, result.turns));
    return { turns, finale, pulled: pulled(settle(dating)) };
  }

  function endTalk(result) {
    const { fast, place, first } = stage;
    const { turns, finale, pulled: count } = save(result);
    go({ name: result.won ? "won" : "lost", result, table: place === "table", fast, finale, first: fast ? first : { ...result, turns }, before: fast ? first?.think : null, fixes: fixesFrom(result.turns), pulled: count });
  }

  const talkTo = (extra = {}) => go({ name: "talk", run: Date.now(), ...extra });
  const fixes = stage.fixes || [];
  const share = { ask, voice };
  const screen = () => {
    switch (stage.name) {
      case "meet": return <Meet night={night} voice={voice} prepare={load} refMid={refMid} onVoice={onVoice} onDone={() => go({ name: "build" })} />;
      case "build": return <Build {...share} night={id} title="From memory" tasks={buildTasks(night, due, wordByZh)} onDone={(turns) => { setWarmup(turns); update((s) => logTurns(s, turns)); talkTo(); }} />;
      case "soondubu": return <Build {...share} night={id} title="Soondubu with the boys" image={SCENES.soondubu} tasks={fixTasks(fixes)} onDone={(turns) => { update((s) => logTurns(s, turns)); onClose(); }} />;
      case "talk": {
        const table = stage.place === "table";
        return <Talk key={stage.run} {...share} person={person} night={night} place={stage.place || "date"} scene={table ? SCENES.table : null} goals={table ? TABLE.goals : night.goals} words={wordsFor(id).slice(-14)} review={due.slice(0, 4)} twist={twist} threat={table ? BOTTLE : RIVAL} fast={stage.fast} onEnd={endTalk} onLeave={(result) => { save(result); onClose(); }} />;
      }
      case "won": return <Pulled person={person} night={night} table={stage.table} fast={stage.fast} finale={stage.finale} result={stage.result} before={stage.before} fixes={fixes} pulled={stage.pulled} voice={voice} onFaster={() => talkTo({ fast: true, first: stage.first })} onClose={onClose} />;
      default: return <LostHer gone={stage.result.gone} table={stage.table} fast={stage.fast} result={stage.result} before={stage.before} fixes={fixes} voice={voice} onTable={() => talkTo({ place: "table", first: stage.first })} onBoys={() => go({ name: "soondubu", fixes })} onAgain={() => talkTo(stage.fast ? { fast: true, first: stage.first } : {})} onClose={onClose} />;
    }
  };
  const round = ROUNDS.some(([k]) => k === stage.name) && stage.name !== "talk";
  return (
    <>
      {round && <Rounds stage={stage.name} onLeave={onClose} onSkip={() => (stage.name === "meet" ? go({ name: "build" }) : talkTo())} />}
      {screen()}
      {locked && <div className="gate-wrap" role="dialog" aria-modal="true" aria-label="Passcode"><PasscodeGate wrong={locked === "wrong"} onSubmit={unlock} onClose={onClose} /></div>}
    </>
  );
}
