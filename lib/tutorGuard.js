// Input checks, a per-IP rate limit and an optional passcode for /api/tutor.
// The deployed app is public, so these stop strangers from spending the Gemini key.

const LIMITS = { historyItems: 40, textChars: 1000, contentChars: 4000, toneItems: 60, fieldChars: 200 };
const RATE = { windowMs: 60_000, max: 20 };

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

export function validateTutorRequest(body) {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid request." };
  const { history = [], text = "", toneReport = [], level, topic, start } = body;
  if (!Array.isArray(history) || history.length > LIMITS.historyItems) return { ok: false, error: "Conversation history is too long." };
  if (typeof text !== "string" || text.length > LIMITS.textChars) return { ok: false, error: "Message is too long." };
  if (!Array.isArray(toneReport) || toneReport.length > LIMITS.toneItems) return { ok: false, error: "Tone report is invalid." };
  if (!start && !text.trim()) return { ok: false, error: "Say or type something first." };
  const cleanHistory = history
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, LIMITS.contentChars) }));
  const cleanTones = toneReport.map((r) => ({
    char: str(r?.char, 4),
    mark: str(r?.mark, 12),
    tone: Number.isInteger(r?.tone) ? r.tone : 0,
    detected: Number.isInteger(r?.detected) ? r.detected : null,
    verdict: str(r?.verdict, 12),
  }));
  return {
    ok: true,
    data: {
      history: cleanHistory,
      text,
      toneReport: cleanTones,
      level: str(level, LIMITS.fieldChars) || "beginner",
      topic: str(topic, LIMITS.fieldChars) || "daily life",
      start: start === true,
    },
  };
}

const hits = new Map();
export function rateLimit(key, now = Date.now()) {
  const recent = (hits.get(key) || []).filter((t) => now - t < RATE.windowMs);
  if (recent.length >= RATE.max) {
    hits.set(key, recent);
    return false;
  }
  hits.set(key, [...recent, now]);
  return true;
}

// If TUTOR_PASSCODE is set, the request must carry it. Unset = open (fine for local dev).
export function checkPasscode(given, expected = process.env.TUTOR_PASSCODE) {
  if (!expected) return true;
  if (typeof given !== "string" || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
