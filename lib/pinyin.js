import { customPinyin, pinyin } from "pinyin-pro";

// Readings pinyin-pro gets wrong in the lines we teach.
customPinyin({ 教我: "jiāo wǒ", 教你: "jiāo nǐ", 嗨: "hāi", 有空: "yǒu kòng", 没空: "méi kòng", 朋友: "péng you", 谢谢: "xiè xie", 谁: "shéi" });

const HAN = /\p{Script=Han}/u;

// Splits Chinese text into syllables with expected spoken tones.
// pinyin-pro already applies 一/不 tone changes; we add third-tone sandhi (3-3 -> 2-3).
export function syllables(text) {
  const chars = [...(text || "")].filter((ch) => HAN.test(ch));
  if (!chars.length) return [];
  const joined = chars.join("");
  const nums = pinyin(joined, { type: "array", toneType: "num" });
  const marks = pinyin(joined, { type: "array", toneType: "symbol" });
  const out = chars.map((ch, i) => {
    const m = /^([a-zü]+)(\d)$/.exec(nums[i] || "");
    const tone = m ? Number(m[2]) : 0;
    return { char: ch, base: m ? m[1] : nums[i], tone, written: tone, mark: marks[i] };
  });
  // Third-tone sandhi: in a run of 3rd tones every one but the last becomes 2nd.
  for (let i = out.length - 2; i >= 0; i--) {
    if (out[i].tone === 3 && out[i + 1].tone === 3 && out[i + 1].written === 3) out[i].tone = 2;
  }
  return out;
}

export function toPinyin(text) {
  return pinyin(text || "", { toneType: "symbol", nonZh: "consecutive" })
    .replace(/\s+([，。？！、；：,.?!;:…])/g, "$1")
    .replace(/([“‘(（])\s+/g, "$1")
    .replace(/\s+/g, " ").trim();
}

export const TONE_NAMES = { 0: "neutral", 1: "1st (high flat)", 2: "2nd (rising)", 3: "3rd (low dip)", 4: "4th (falling)" };
