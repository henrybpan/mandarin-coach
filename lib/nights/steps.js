// The listening round: meet a word, then keep picking old ones out by ear so nothing is heard only once.
const CHOICES = 3;

export function shuffle(list, rand = Math.random) {
  return list.reduce((out, x) => { const i = Math.floor(rand() * (out.length + 1)); return [...out.slice(0, i), x, ...out.slice(i)]; }, []);
}

const pick = (item, pool, rand) => ({
  type: "pick", item,
  options: shuffle([item, ...shuffle(pool.filter((x) => x.zh !== item.zh), rand).slice(0, CHOICES - 1)], rand),
});

/** meet 1, meet 2, pick 1, meet 3, pick 2, ... then the last word, then whole sentences. */
export function meetSteps({ words, lines }, rand = Math.random) {
  const steps = words.flatMap((w, i) => {
    const seen = words.slice(0, i + 1);
    return i === 0 ? [{ type: "meet", item: w }] : [{ type: "meet", item: w }, pick(words[i - 1], seen.length >= CHOICES ? seen : words, rand)];
  });
  return [...steps, pick(words[words.length - 1], words, rand), ...lines.map((l) => pick(l, lines, rand))];
}

/** A wrong pick comes round again a couple of steps later. */
export function retryLater(steps, at) {
  const again = { ...steps[at], options: shuffle(steps[at].options), retry: true };
  const slot = Math.min(steps.length, at + 3);
  return [...steps.slice(0, slot), again, ...steps.slice(slot)];
}

/** Things to say from memory: words you're about to forget first, then tonight's. */
export function buildTasks(night, due, wordByZh) {
  const old = due.filter((zh) => !night.words.some((w) => w.zh === zh)).slice(0, 3).map((zh) => {
    const w = wordByZh(zh);
    return { key: `due-${zh}`, ask: `From before: how do you say “${w.en}”?`, say: zh, frame: `It starts with “${[...zh][0]}”`, fix: { zh, en: w.en } };
  });
  return [...old, ...night.builds.map((b, i) => ({ key: `b${i}`, ...b, build: i }))];
}

export const fixTasks = (fixes) => fixes.map((f, i) => ({ key: `f${i}`, ask: `You said “${f.said}”. You meant “${f.en}”.`, say: f.zh, frame: "", fix: { zh: f.zh, en: f.en } }));
