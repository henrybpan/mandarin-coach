import { checkPasscode, rateLimit } from "../../../lib/tutorGuard";
import { hasChinese } from "../../../lib/nights/vocab";
import { herVoice, sources } from "../../../lib/nights/voices";

export const runtime = "nodejs";

const MAX_CHARS = 200;
const json = (body, status) => Response.json(body, { status });

export async function POST(req) {
  if (!checkPasscode(req.headers.get("x-passcode"))) return json({ error: "passcode" }, 401);
  const ip = (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  if (!rateLimit(`voice:${ip}`)) return json({ error: "Too many requests." }, 429);
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > MAX_CHARS || !hasChinese(text)) return json({ error: "Nothing to say." }, 400);
  const gatewayToken = process.env.AI_GATEWAY_API_KEY || req.headers.get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN;
  const audio = await herVoice(text, body.pace, sources({ gatewayToken, geminiKey: process.env.GEMINI_API_KEY }));
  if (!audio) return json({ error: "unavailable" }, 503);
  return new Response(audio, { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=31536000" } });
}
