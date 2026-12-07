import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { API_BASE } from "./config";

/**
 * API client for the Stoq web app routes (/api/markets, /api/pools, /api/pro, ...).
 * - Times out, rejects non JSON answers, and falls back to the last good value (memory, then disk).
 * - Never exposes upstream detail: thrown errors carry one friendly line; raw detail goes to the dev log only.
 */
export class ApiError extends Error {
  status: number;
  constructor(status: number, friendly = "Could not load this right now. Pull to refresh.") {
    super(friendly);
    this.status = status;
  }
}

const memo = new Map<string, unknown>();
const KEY = "stoq:api:";
const url = (path: string) => (path.startsWith("http") ? path : `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`);
const logRaw = (where: string, e: unknown) => { if (__DEV__) console.warn(`[api] ${where}`, e); };

export async function getJSON<T>(path: string, { timeoutMs = 10_000, fallback = true }: { timeoutMs?: number; fallback?: boolean } = {}): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url(path), { signal: ctl.signal, headers: { accept: "application/json" } });
    if (!(r.headers.get("content-type") ?? "").includes("application/json")) throw new ApiError(r.status);
    const j = (await r.json()) as T;
    if (!r.ok) throw new ApiError(r.status);
    memo.set(path, j);
    AsyncStorage.setItem(KEY + path, JSON.stringify(j)).catch(() => {});
    return j;
  } catch (e) {
    logRaw(`GET ${path}`, e);
    if (fallback) {
      if (memo.has(path)) return memo.get(path) as T;
      try { const s = await AsyncStorage.getItem(KEY + path); if (s) return JSON.parse(s) as T; } catch {}
    }
    throw e instanceof ApiError ? e : new ApiError(0);
  } finally {
    clearTimeout(t);
  }
}

/** POST JSON. Pass a friendly message for the action ("Could not place the order"). */
export async function postJSON<T>(path: string, body: unknown, { friendly, headers, timeoutMs = 20_000 }: { friendly?: string; headers?: Record<string, string>; timeoutMs?: number } = {}): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url(path), { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", accept: "application/json", ...headers }, body: JSON.stringify(body) });
    const ct = r.headers.get("content-type") ?? "";
    const j = ct.includes("application/json") ? await r.json() : null;
    if (!r.ok || !j) { logRaw(`POST ${path} ${r.status}`, j); throw new ApiError(r.status, friendly); }
    return j as T;
  } catch (e) {
    logRaw(`POST ${path}`, e);
    throw e instanceof ApiError ? e : new ApiError(0, friendly);
  } finally {
    clearTimeout(t);
  }
}

export interface UseApi<T> { data: T | null; error: string | null; loading: boolean; refreshing: boolean; refresh: () => Promise<void> }

/**
 * Fetch and poll a route. Pauses while the app is in the background. `error` is always a friendly line.
 * Pass path null to skip (e.g. until a wallet address exists).
 */
export function useApi<T>(path: string | null, { every = 0 }: { every?: number } = {}): UseApi<T> {
  const [data, setData] = useState<T | null>(() => (path && memo.has(path) ? (memo.get(path) as T) : null));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path && !memo.has(path));
  const [refreshing, setRefreshing] = useState(false);
  const live = useRef(true);
  const load = useCallback(async () => {
    if (!path) return;
    try {
      const j = await getJSON<T>(path);
      if (live.current) { setData(j); setError(null); }
    } catch (e) {
      if (live.current) setError(e instanceof Error ? e.message : "Could not load this right now.");
    } finally {
      if (live.current) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    live.current = true;
    load();
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => { if (every && !id) id = setInterval(load, every); };
    const stop = () => { if (id) clearInterval(id); id = undefined; };
    start();
    const sub = AppState.addEventListener("change", (s) => (s === "active" ? (load(), start()) : stop()));
    return () => { live.current = false; stop(); sub.remove(); };
  }, [load, every]);
  const refresh = useCallback(async () => { setRefreshing(true); await load(); setRefreshing(false); }, [load]);
  return { data, error, loading, refreshing, refresh };
}
