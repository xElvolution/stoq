"use client";
import { useCallback, useEffect, useState } from "react";
import type { PerpsState } from "@/lib/perps/server";

const POLL_MS = 20_000;
const listeners = new Set<(d: PerpsState | null, err: string | null) => void>();
let data: PerpsState | null = null;
let error: string | null = null;
let inflight: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let users = 0;

function emit() {
  for (const l of listeners) l(data, error);
}

async function load() {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
  if (inflight) return inflight;
  inflight = fetch("/api/perps")
    .then(async (r) => {
      const j = (await r.json()) as PerpsState;
      const err = j.error ?? null;
      const same = data === j || (data != null && error === err && JSON.stringify(data) === JSON.stringify(j));
      data = j;
      error = err;
      if (!same) emit();
    })
    .catch((e) => {
      error = String(e);
      emit();
    })
    .finally(() => { inflight = null; });
  return inflight;
}

function start() {
  users++;
  if (typeof window === "undefined") return;
  if (timer == null) {
    load();
    timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    document.addEventListener("visibilitychange", onVis);
  }
}

function onVis() {
  if (document.visibilityState === "visible") load();
}

function stop() {
  users = Math.max(0, users - 1);
  if (users === 0 && timer != null) {
    clearInterval(timer);
    timer = null;
    document.removeEventListener("visibilitychange", onVis);
  }
}

/** Shared /api/perps poll: one in-flight request, 20s, paused in a hidden tab. */
export function usePerpsState(_ms?: number) {
  const [state, setState] = useState<{ data: PerpsState | null; error: string | null }>({ data, error });
  const loadCb = useCallback(() => load(), []);
  useEffect(() => {
    start();
    const l = (d: PerpsState | null, err: string | null) => setState({ data: d, error: err });
    listeners.add(l);
    setState({ data, error });
    return () => { listeners.delete(l); stop(); };
  }, []);
  return { data: state.data, error: state.error, reload: loadCb };
}
