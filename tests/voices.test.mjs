import test from "node:test";
import assert from "node:assert/strict";
import { rankVoices, chooseVoice } from "../lib/voices.js";

const mac = [
  { name: "Google 普通话（中国大陆）", lang: "zh-CN", localService: false },
  { name: "Tingting", lang: "zh-CN", localService: true },
  { name: "Lili (Premium)", lang: "zh-CN", localService: true },
  { name: "Tingting (Enhanced)", lang: "zh-CN", localService: true },
  { name: "Grandma (Chinese (China mainland))", lang: "zh-CN", localService: true },
  { name: "Sinji", lang: "zh-HK", localService: true },
  { name: "Meijia", lang: "zh-TW", localService: true },
  { name: "Samantha", lang: "en-US", localService: true },
];

test("Mac Premium beats Enhanced beats basic beats Google", () => {
  assert.deepEqual(rankVoices(mac).map((v) => v.name).slice(0, 4), [
    "Lili (Premium)", "Tingting (Enhanced)", "Tingting", "Google 普通话（中国大陆）",
  ]);
});

test("Cantonese, Taiwanese and English voices are excluded", () => {
  const names = rankVoices(mac).map((v) => v.name);
  assert.ok(!names.includes("Sinji") && !names.includes("Meijia") && !names.includes("Samantha"));
});

test("a saved choice wins, even Google; a missing one falls back to the best", () => {
  assert.equal(chooseVoice(mac, "Google 普通话（中国大陆）").name, "Google 普通话（中国大陆）");
  assert.equal(chooseVoice(mac, "Voice from my phone").name, "Lili (Premium)");
  assert.equal(chooseVoice([], "x"), null);
});

test("Edge natural voices rank above plain local ones", () => {
  const edge = [{ name: "Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)", lang: "zh-CN", localService: false }, { name: "Microsoft Huihui - Chinese", lang: "zh-CN", localService: true }];
  assert.equal(rankVoices(edge)[0].name.includes("Xiaoxiao"), true);
});
