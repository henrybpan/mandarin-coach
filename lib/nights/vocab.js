// Keeps her inside the words you know. The AI is told to; this checks that it did.
const HAN = /\p{Script=Han}+/gu;
const ALWAYS = ["薇薇", "哈哈", "啊", "哦", "嗯", "哎", "呀", "吧"];

/** Pieces of Chinese in `text` that aren't made of known words, longest known word first. */
export function unknownIn(text, known) {
  const words = [...new Set([...known, ...ALWAYS])].sort((a, b) => b.length - a.length);
  return (text.match(HAN) || []).flatMap((run) => {
    let rest = run, odd = "";
    const found = [];
    while (rest) {
      const hit = words.find((w) => rest.startsWith(w));
      if (hit) {
        if (odd) found.push(odd);
        odd = "";
      } else odd += [...rest][0];
      rest = rest.slice(hit ? hit.length : [...rest][0].length);
    }
    return odd ? [...found, odd] : found;
  });
}

const NEW_WORD_MAX = 3; // characters

/** How far a line goes past what you know: 0 or 1 short new word is fine, more is too much. */
export function newWordsIn(text, known) {
  return [...new Set(unknownIn(text, known))];
}
export function staysInReach(text, known) {
  const odd = newWordsIn(text, known);
  return odd.length <= 1 && odd.every((w) => [...w].length <= NEW_WORD_MAX);
}

export const hasChinese = (text) => /\p{Script=Han}/u.test(text || "");
