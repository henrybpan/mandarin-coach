// Server only: one turn of conversation, or one check of something said from memory.
import { GoogleGenAI } from "@google/genai";
import { checkPrompt, herPrompt } from "./prompt.js";
import { race } from "./race.js";
import { readCheck, readTurn } from "./turn.js";

export const TALK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash"];

const his = ({ audio, said }) => (audio ? { inlineData: { mimeType: "audio/wav", data: audio } } : { text: said });

const OPENING = "Open the scene. You speak first: one short, in-character line that gives him something easy to answer in Chinese. heard is empty.";

function client() {
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta", retryOptions: { attempts: 1 } } });
}

export async function answer(data, { ai = client(), models = TALK_MODELS } = {}) {
  const check = data.mode === "check";
  const systemInstruction = check ? checkPrompt(data) : herPrompt(data);
  const opening = !check && !data.history.length;
  // only his words go in the message: anything else in there can end up in "heard"
  const parts = [opening ? { text: OPENING } : his(data)];
  let loose = null, slips = 0; // she said something usable but with too many new words: better than a long silence
  const ask = async (model, abortSignal) => {
    const res = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: { systemInstruction, responseMimeType: "application/json", maxOutputTokens: 1200, temperature: check ? 0 : 0.9, abortSignal },
    });
    const raw = res.text || "";
    if (check) return readCheck(raw, data.said);
    const where = { night: data.night, place: data.place, opening, history: data.history, voice: Boolean(data.audio), typed: data.said };
    try {
      return readTurn(raw, where);
    } catch (e) {
      loose ??= tryLoose(raw, where);
      slips += 1;
      if (loose && slips > 1) return loose;
      throw e;
    }
  };
  try {
    // the first model gets a second go after the others
    return await race([...models, models[0]], ask);
  } catch (e) {
    if (loose) return { value: loose, model: "loose", failures: e.failures || [] };
    throw e;
  }
}

function tryLoose(raw, where) {
  try {
    return readTurn(raw, { ...where, strict: false });
  } catch {
    return null;
  }
}
