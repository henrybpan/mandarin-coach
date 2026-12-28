// Server only: her voice. Tries Vercel's AI Gateway, then the Gemini key, and gives up quickly so the
// browser's own voice can take over.
import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-3.8-flash-tts";
const VOICE = "zh-cn-techagent-1"; // native Mandarin, 23, from Shanghai
const STYLES = {
  talk: "playful and relaxed, a little teasing, unhurried, speaking clearly to a beginner",
  slow: "warm, slow and very clear, every syllable fully pronounced for a beginner",
};
const REST_MS = 10 * 60_000; // after a refusal (no credit, daily limit), leave that source alone for a while
const TIMEOUT_MS = 9000;
const resting = new Map();

class Refused extends Error {}

async function fromGateway(text, style, token) {
  const res = await fetch("https://ai-gateway.vercel.sh/v4/ai/speech-model", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "ai-gateway-protocol-version": "0.0.1",
      "ai-speech-model-specification-version": "4",
      "ai-model-id": `google/${MODEL}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text, voice: VOICE, instructions: style, outputFormat: "wav" }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if ([401, 402, 403, 429].includes(res.status)) throw new Refused(`Gateway ${res.status}`);
  if (!res.ok) throw new Error(`Gateway ${res.status}`);
  return Buffer.from((await res.json()).audio, "base64");
}

async function fromGemini(text, style, apiKey) {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta", timeout: TIMEOUT_MS } });
  try {
    const out = await ai.interactions.create({
      model: MODEL,
      input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: VOICE }] },
    }, { maxRetries: 0 });
    if (!out.output_audio?.data) throw new Error("No audio came back");
    return Buffer.from(out.output_audio.data, "base64");
  } catch (e) {
    if (/\b(401|403|429)\b|rate limit|quota/i.test(`${e.status} ${e.message}`)) throw new Refused(e.message);
    throw e;
  }
}

export function sources({ gatewayToken, geminiKey }) {
  return [
    gatewayToken && { name: "gateway", make: (text, style) => fromGateway(text, style, gatewayToken) },
    geminiKey && { name: "gemini", make: (text, style) => fromGemini(text, style, geminiKey) },
  ].filter(Boolean);
}

/** Returns WAV bytes, or null when no source can speak right now. */
export async function herVoice(text, pace, from, now = Date.now()) {
  for (const { name, make } of from) {
    if ((resting.get(name) || 0) > now) continue;
    try {
      return await make(text, STYLES[pace] || STYLES.talk);
    } catch (e) {
      console.warn("Voice source failed", { name, error: String(e.message).slice(0, 200) });
      if (e instanceof Refused) resting.set(name, now + REST_MS);
    }
  }
  return null;
}

export { Refused };
export const wakeAll = () => resting.clear();
