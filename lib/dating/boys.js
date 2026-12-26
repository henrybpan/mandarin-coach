// After you lose her: soondubu with the boys. They roast what you said, then make you say it right.
import { lineById } from "./vivian.js";

const FRIENDS = ["Danny", "Wes", "Eric", "Jason"];
const MAX_ROASTS = 3;

/** Lines you didn't get first try, the funniest ones (a different real word) first. */
export const missedPlays = (plays) =>
  plays.filter((p) => !p.clean || p.attempts > 1).sort((a, b) => Number(!!b.heard) - Number(!!a.heard));

function roast(play) {
  const line = lineById(play.lineId);
  const slip = (line.slips || []).find((s) => s.en === play.heard);
  return slip ? slip.roast : `bro said “${line.zh}” and she just blinked`;
}

/** [{ who, text }] in the order they pile on. */
export function roastsFor(plays, { sniped = false, crashed = false } = {}) {
  const missed = missedPlays(plays).slice(0, MAX_ROASTS).map(roast);
  const texts = [
    crashed ? "bro CRASHED the Cluely table 💀" : sniped ? "not Kevin again 😭" : "so she just left?",
    ...(missed.length ? missed : ["bro played it safe the whole night"]),
  ];
  return texts.map((text, i) => ({ who: FRIENDS[i % FRIENDS.length], text }));
}

/** The missed lines as one-choice beats, with the boys reacting instead of her. */
export const practiceBeats = (plays) =>
  missedPlays(plays).map((p) => {
    const line = lineById(p.lineId);
    return {
      she: { zh: "再说一次。", en: p.heard ? `Say it again. “${p.heard}” is crazy.` : "Say it again." },
      yes: { zh: "对！就是这样。", en: "Yes! Just like that." },
      react: (slip) => ({ zh: `又是${slip.zh}？`, en: `“${slip.en}” again?` }),
      [line.slips ? "bold" : "safe"]: line,
    };
  });
