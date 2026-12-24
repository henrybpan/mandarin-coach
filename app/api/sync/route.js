import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { mergeStates } from "../../../lib/merge";
import { rateLimit, checkPasscode } from "../../../lib/tutorGuard";

export const runtime = "nodejs";

// Production keeps the real progress; local dev and previews use a separate file.
const PATH = process.env.VERCEL_ENV === "production" ? "progress/main.json" : "progress/dev.json";
const MAX_BYTES = 3_000_000; // well under Vercel's 4.5 MB request limit
const MAX_ATTEMPTS = 3;

const reply = (status, data, error = null) => Response.json({ success: !error, data, error }, { status });
const isState = (x) => !!x && typeof x === "object" && !Array.isArray(x) && typeof x.cards === "object";

async function readRemote() {
  const res = await get(PATH, { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) return { remote: null, etag: null };
  const text = await new Response(res.stream).text();
  // get() reports a weak ETag (W/"…"); conditional writes need the strong form.
  return { remote: JSON.parse(text), etag: res.blob.etag.replace(/^W\//, "") };
}

async function writeRemote(state, etag) {
  const body = JSON.stringify(state);
  const opts = { access: "private", contentType: "application/json", addRandomSuffix: false, cacheControlMaxAge: 60 };
  return put(PATH, body, etag ? { ...opts, ifMatch: etag } : { ...opts, allowOverwrite: false });
}

// POST { base, local } -> merges this device's changes into the saved progress and returns the result.
export async function POST(req) {
  if (!process.env.TUTOR_PASSCODE) return reply(503, null, "Sync is off: set TUTOR_PASSCODE on the server first.");
  if (!checkPasscode(req.headers.get("x-passcode"))) return reply(401, null, "Wrong or missing passcode.");
  const ip = (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  if (!rateLimit(`sync:${ip}`)) return reply(429, null, "Syncing too often. Try again in a minute.");

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return reply(413, null, "Progress is too large to sync.");
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400, null, "Request body must be JSON.");
  }
  if (!isState(body?.local)) return reply(400, null, "Missing progress to sync.");
  const base = isState(body.base) ? body.base : null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const { remote, etag } = await readRemote();
      const merged = mergeStates(base, body.local, remote);
      if (!remote || JSON.stringify(merged) !== JSON.stringify(remote)) await writeRemote(merged, etag);
      return reply(200, { state: merged, savedAt: Date.now() });
    } catch (e) {
      const conflict = e instanceof BlobPreconditionFailedError || /already exists/i.test(e?.message || "");
      if (conflict && attempt < MAX_ATTEMPTS) continue; // another device saved first: merge again
      console.error("Sync failed", { attempt, error: e?.message });
      return reply(502, null, "Couldn't reach cloud storage. Your progress is still saved on this device.");
    }
  }
  return reply(409, null, "Another device kept saving at the same time. Try again.");
}
