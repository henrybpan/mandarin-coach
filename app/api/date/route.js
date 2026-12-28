import { checkPasscode, rateLimit } from "../../../lib/tutorGuard";
import { answer } from "../../../lib/nights/ask";
import { readRequest } from "../../../lib/nights/turn";

export const runtime = "nodejs";

const json = (body, status = 200) => Response.json(body, { status });

export async function POST(req) {
  if (!checkPasscode(req.headers.get("x-passcode"))) return json({ error: "passcode" }, 401);
  if (!process.env.GEMINI_API_KEY) return json({ error: "She can't talk yet: GEMINI_API_KEY isn't set on the server." }, 500);
  const ip = (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  if (!rateLimit(`date:${ip}`)) return json({ error: "Slow down a second, then try again." }, 429);
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Request body must be JSON." }, 400);
  }
  const request = readRequest(body);
  if (!request.ok) return json({ error: request.error }, 400);
  try {
    const { value, model, failures } = await answer(request.data);
    if (failures.length) console.warn("Date model fallback", { used: model, failures });
    return json(value);
  } catch (e) {
    console.error("Date turn failed", e.message, e.failures);
    return json({ error: "She didn't catch that, the connection dropped. Say it again." }, 502);
  }
}
