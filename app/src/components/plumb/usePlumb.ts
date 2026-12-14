"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AssetPayload, BoardPayload, WalletPayload } from "@/lib/plumb/types";

export function usePoll<T>(url: string | null, everyMs: (d: T | null) => number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const last = useRef<T | null>(null);
  const load = useCallback(async () => {
    if (!url) return null;
    try {
      const r = await fetch(url, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Plumb did not load. Try again in a minute.");
      last.current = j;
      setData(j);
      setError(null);
      return j as T;
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Plumb did not load. Try again in a minute.");
      return last.current;
    } finally {
      setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    last.current = null;
    setData(null);
    setError(null);
    setLoading(!!url);
    if (!url) return;
    let dead = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      const d = await load();
      if (!dead) timer = setTimeout(run, everyMs(d));
    };
    run();
    return () => { dead = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);
  return { data, error, loading, reload: load };
}

/** The live board. Polls faster while the engine is still warming up. */
export function usePlumbBoard() {
  return usePoll<BoardPayload>("/api/plumb", (d) => (!d || d.warming || d.rows.length === 0 ? 5_000 : 30_000));
}

/** One token. Polls faster while its size ladder is being priced. */
export function usePlumbAsset(symbol: string) {
  return usePoll<AssetPayload>("/api/plumb/asset?symbol=" + encodeURIComponent(symbol), (d) => (!d || d.ladderPending || d.ladder.length === 0 ? 6_000 : 30_000));
}

/** One wallet's Plumb holdings. Pass null to stay idle. */
export function usePlumbWallet(address: string | null) {
  return usePoll<WalletPayload>(address ? "/api/plumb/wallet?address=" + encodeURIComponent(address) : null, () => 30_000);
}
