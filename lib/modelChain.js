// Try each Gemini model in order. A model that is busy (503/429), errors or is too slow
// gets skipped, so one overloaded model never stalls the tutor.

export const DEFAULT_MODELS = ["gemini-3-flash-preview", "gemini-2.5-flash", "gemini-3.8-flash"];
export const ATTEMPT_TIMEOUT_MS = 15_000;

export function modelList(envValue) {
  const fromEnv = (envValue || "").split(",").map((m) => m.trim()).filter(Boolean);
  return fromEnv.length ? fromEnv : DEFAULT_MODELS;
}

// generate(model, abortSignal) must resolve to the response text.
export async function runWithFallback(models, generate, { timeoutMs = ATTEMPT_TIMEOUT_MS } = {}) {
  const failures = [];
  for (const model of models) {
    const ctl = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => { ctl.abort(); reject(new Error(`timed out after ${timeoutMs}ms`)); }, timeoutMs);
    });
    try {
      const text = await Promise.race([generate(model, ctl.signal), timeout]);
      return { model, text, failures };
    } catch (e) {
      failures.push({ model, error: e?.message || String(e) });
    } finally {
      clearTimeout(timer);
    }
  }
  const err = new Error(`All models failed: ${failures.map((f) => `${f.model} (${f.error.slice(0, 80)})`).join("; ")}`);
  err.failures = failures;
  throw err;
}
