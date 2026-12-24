import { GoogleGenAI } from "@google/genai";
import { validateTutorRequest, rateLimit, checkPasscode } from "../../../lib/tutorGuard";
import { modelList, runWithFallback } from "../../../lib/modelChain";

export const runtime = "nodejs";

// Comma-separated; tried in order, skipping busy or slow models.
const MODELS = modelList(process.env.GEMINI_MODELS || process.env.GEMINI_MODEL);

function systemPrompt({ level, topic }) {
  return `You are Lǎoshī, a warm, witty Mandarin tutor having a real spoken conversation with Henry, an English-speaking learner.
Level: ${level}. Today's conversation topic: ${topic}.
Henry wants everyday conversational Mandarin so he can travel in China and talk with his relatives there.

How you converse:
- Keep the conversation genuinely going: react to what he said, share a little about "yourself", ask one follow-up question each turn.
- Reply in simple, natural Mandarin pitched just above his level: 1-2 short sentences, mostly words he likely knows, at most one new word per turn.
- If he writes in English or says he's stuck, teach him how to say it, then keep the conversation going.
- Never lecture. Corrections go in the feedback, not in your reply.

How you correct (the feedback field):
- You receive what speech recognition heard plus a TONE REPORT from a pitch tracker: for each syllable, the expected tone and the tone detected from his voice.
  The pitch tracker is approximate. Mention a tone error only when the report marks it "wrong"; treat "unsure" as a gentle hint at most.
  Explain tone errors concretely (e.g. "好 hǎo should dip low; yours fell like 4th tone hào").
- Speech recognition auto-corrects toward real words, so odd word choices may be recognition noise; if a sentence looks garbled, say so kindly.
- Fix grammar and word choice, and give a more natural version when his sentence is understandable but unnatural.
- Add 0-2 flashcards for words he got wrong, didn't know, or the new word you introduced.

Respond with ONLY a JSON object, no markdown fences:
{
  "reply": "your Mandarin reply in simplified characters",
  "reply_pinyin": "pinyin with tone marks",
  "reply_english": "English translation",
  "feedback": {
    "understood_as": "English meaning of what he said (empty string on the first turn if he said nothing)",
    "praise": "one short specific encouragement, or empty string",
    "tone_notes": ["0-3 short notes on tones"],
    "corrections": [{"you_said": "", "better": "", "pinyin": "", "why": ""}],
    "natural_version": {"hanzi": "", "pinyin": "", "english": ""}
  },
  "new_cards": [{"hanzi": "", "pinyin": "", "english": ""}]
}
Use null for natural_version when his sentence was already natural.`;
}

function formatToneReport(report) {
  if (!report?.length) return "TONE REPORT: none (typed input or no audio)";
  const lines = report.map((r) => {
    const exp = r.tone === 0 ? "neutral" : `tone ${r.tone}`;
    const det = r.detected ? `tone ${r.detected}` : "not detected";
    return `${r.char} (${r.mark}): expected ${exp}, heard ${det} -> ${r.verdict}`;
  });
  return `TONE REPORT:\n${lines.join("\n")}`;
}

function parseJson(text) {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("Tutor did not return JSON");
  return JSON.parse(text.slice(start, end + 1));
}

const json = (body, status = 200) => Response.json(body, { status });

export async function POST(req) {
  if (!process.env.GEMINI_API_KEY) {
    return json({ error: "Missing GEMINI_API_KEY. Add it to .env.local (or the Vercel project's environment variables) and restart." }, 500);
  }
  if (!checkPasscode(req.headers.get("x-passcode"))) {
    return json({ error: "Wrong or missing tutor passcode. Enter it in Settings." }, 401);
  }
  const ip = (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  if (!rateLimit(ip)) return json({ error: "Too many requests. Wait a minute and try again." }, 429);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Request body must be JSON." }, 400);
  }
  const parsed = validateTutorRequest(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const { history, text, toneReport, level, topic, start } = parsed.data;

  const contents = history.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const latest = start
    ? `(Start the conversation: greet Henry and open the topic "${topic}" with an easy question. Leave feedback fields empty.)`
    : `Henry said: "${text}"\n${formatToneReport(toneReport)}`;
  contents.push({ role: "user", parts: [{ text: latest }] });

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
    const { model, text: raw, failures } = await runWithFallback(MODELS, async (m, abortSignal) => {
      const res = await ai.models.generateContent({
        model: m,
        contents,
        config: {
          systemInstruction: systemPrompt({ level, topic }),
          responseMimeType: "application/json",
          maxOutputTokens: 4096,
          abortSignal,
        },
      });
      const out = res.text || "";
      parseJson(out); // a model that returns broken JSON counts as a failure, so the next one is tried
      return out;
    });
    if (failures.length) console.warn("Tutor model fallback", { used: model, failures });
    return json(parseJson(raw));
  } catch (e) {
    console.error("Tutor request failed", e);
    return json({ error: "The tutor couldn't answer just now. Try again in a moment." }, 502);
  }
}
