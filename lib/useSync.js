"use client";
// Keeps this browser's progress in step with the cloud copy: syncs on open, when the
// tab comes back into view, and a few seconds after any change.
import { useCallback, useEffect, useRef, useState } from "react";
import { mergeStates, forSync } from "./merge";

const BASE_KEY = "mandarin-coach-v1-base";
const DEBOUNCE_MS = 5000;

function loadBase() {
  try {
    return JSON.parse(localStorage.getItem(BASE_KEY) || "null");
  } catch {
    return null;
  }
}

function saveBase(state) {
  try {
    localStorage.setItem(BASE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Could not save sync base", e);
  }
}

// replaceState(next, { quiet: true }) must swap in the merged state without toasts.
export function useSync(state, replaceState) {
  const passcode = state?.settings?.tutorPasscode || "";
  const [status, setStatus] = useState({ phase: passcode ? "idle" : "off", at: null, error: "" });
  const stateRef = useRef(state);
  const appliedRef = useRef(null);
  const busyRef = useRef(false);
  stateRef.current = state;

  const syncNow = useCallback(async () => {
    const current = stateRef.current;
    const code = current?.settings?.tutorPasscode;
    if (!current || !code || busyRef.current) return;
    busyRef.current = true;
    setStatus((s) => ({ ...s, phase: "syncing", error: "" }));
    const sent = forSync(current);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-passcode": code },
        body: JSON.stringify({ base: loadBase(), local: sent }),
      });
      const out = await res.json();
      if (!res.ok || !out.success) throw new Error(out.error || `Sync failed (${res.status})`);
      const merged = out.data.state;
      saveBase(merged);
      // Changes made while the request was in flight are merged on top, not lost.
      const latest = stateRef.current;
      const next = latest === current ? merged : mergeStates(sent, forSync(latest), merged);
      // The passcode is per device: never take it from the cloud copy.
      const withCode = { ...next, settings: { ...next.settings, tutorPasscode: latest.settings.tutorPasscode } };
      appliedRef.current = withCode;
      replaceState(withCode);
      setStatus({ phase: "ok", at: Date.now(), error: "" });
    } catch (e) {
      setStatus({ phase: "error", at: Date.now(), error: e.message || "Sync failed" });
    } finally {
      busyRef.current = false;
    }
  }, [replaceState]);

  // On open, when the passcode is entered, and whenever the tab comes back into view.
  useEffect(() => {
    if (!passcode) {
      setStatus({ phase: "off", at: null, error: "" });
      return undefined;
    }
    syncNow();
    const onVisible = () => document.visibilityState === "visible" && syncNow();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", syncNow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", syncNow);
    };
  }, [passcode, syncNow]);

  // A few seconds after local changes (but not after applying a sync result).
  useEffect(() => {
    if (!passcode || !state || state === appliedRef.current) return undefined;
    const t = setTimeout(syncNow, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [state, passcode, syncNow]);

  return { status, syncNow };
}
