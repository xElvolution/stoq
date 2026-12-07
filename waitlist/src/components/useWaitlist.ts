"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export interface Status { position: number; total: number; ahead: number; behind: number; refs: number; code: string; number: number; joinedAt: number }
export interface Me { status: Status; link: string; again?: boolean }

const REF_KEY = "stoq.ref";

async function getJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const r = await fetch(url, { cache: "no-store", credentials: "same-origin", ...init });
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

/** One source of truth for the page: the live count, the invite code from the link, and this browser's place in line. */
export function useWaitlist() {
  const [total, setTotal] = useState<number | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [ref, setRef] = useState<string | null>(null);
  const [refValid, setRefValid] = useState(false);
  const mounted = useRef(0);

  const refreshStats = useCallback(async (code?: string | null) => {
    const j = await getJson<{ ok: boolean; total: number; refValid?: boolean }>(`/api/stats${code ? `?ref=${encodeURIComponent(code)}` : ""}`);
    if (j?.ok) { setTotal(j.total); if (code) setRefValid(Boolean(j.refValid)); }
  }, []);
  const refreshMe = useCallback(async () => {
    const j = await getJson<{ ok: boolean } & Partial<Me>>("/api/me");
    if (j?.ok && j.status && j.link) { setMe({ status: j.status, link: j.link }); setTotal(j.status.total); }
    else if (j && !j.ok) setMe(null);
  }, []);

  useEffect(() => {
    mounted.current = performance.now();
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get("ref");
    let code: string | null = null;
    try {
      if (fromUrl && /^[A-Za-z0-9]{7}$/.test(fromUrl)) { localStorage.setItem(REF_KEY, fromUrl); code = fromUrl; }
      else code = localStorage.getItem(REF_KEY);
    } catch { code = fromUrl; }
    setRef(code);
    Promise.all([refreshStats(code), refreshMe()]).finally(() => setReady(true));
  }, [refreshMe, refreshStats]);

  // Live updates: the count every 15s, and your own place every 20s once you're in.
  useEffect(() => {
    const a = setInterval(() => { if (document.visibilityState === "visible") refreshStats(); }, 15000);
    return () => clearInterval(a);
  }, [refreshStats]);
  useEffect(() => {
    if (!me) return;
    const b = setInterval(() => { if (document.visibilityState === "visible") refreshMe(); }, 20000);
    return () => clearInterval(b);
  }, [me, refreshMe]);

  const join = useCallback(async (input: { email: string; x: string; wallet: string; company: string }) => {
    const r = await getJson<{ ok: boolean; error?: string; field?: string; again?: boolean } & Partial<Me>>("/api/join", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, ref: refValid ? ref : null, t: Math.round(performance.now() - mounted.current) }),
    });
    if (!r) return { ok: false as const, error: "We couldn't reach the list. Check your connection and try again." };
    if (!r.ok || !r.status || !r.link) return { ok: false as const, error: r.error || "Something went wrong on our side. Please try again in a moment.", field: r.field };
    setMe({ status: r.status, link: r.link, again: r.again });
    setTotal(r.status.total);
    try { localStorage.removeItem(REF_KEY); } catch {}
    window.scrollTo({ top: 0, behavior: "smooth" });
    return { ok: true as const };
  }, [ref, refValid]);

  const forget = useCallback(async () => {
    await getJson("/api/me", { method: "DELETE" });
    setMe(null);
  }, []);

  return { total, me, ready, refValid, join, forget };
}
