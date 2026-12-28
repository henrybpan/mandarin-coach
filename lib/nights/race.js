// Conversation can't wait for one slow model. Ask the first; if it errors, or hasn't answered
// after `patienceMs`, ask the next one too. The first good answer wins and the rest are dropped.
export function race(models, ask, { patienceMs = 2500, timeoutMs = 12_000 } = {}) {
  return new Promise((resolve, reject) => {
    const control = new AbortController();
    const failures = [];
    let next = 0, open = 0, timer, settled = false;
    const deadline = setTimeout(() => end(reject, new Error(`No answer in ${timeoutMs}ms`)), timeoutMs);
    function end(how, value) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(deadline);
      control.abort();
      if (how === reject) value.failures = failures;
      how(value);
    }
    function start() {
      clearTimeout(timer);
      if (settled) return;
      if (next >= models.length) {
        if (!open) end(reject, new Error("Every model failed"));
        return;
      }
      const model = models[next++];
      open += 1;
      timer = setTimeout(start, patienceMs);
      Promise.resolve().then(() => ask(model, control.signal)).then(
        (value) => end(resolve, { value, model, failures }),
        (e) => { open -= 1; failures.push({ model, error: String(e?.message || e).slice(0, 160) }); start(); }
      );
    }
    start();
  });
}
