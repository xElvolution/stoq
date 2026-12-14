"use client";
import { useCallback, useEffect, useState } from "react";

export type WorldState =
  | { kind: "loading" }
  | { kind: "off" }
  | { kind: "unverified"; appId: string; rpId: string; action: string; environment: "production" | "staging" }
  | { kind: "verified"; at: number | null };

/** Is World ID turned on for this deployment, and is this wallet a verified human. */
export function useWorldStatus(wallet: string | null) {
  const [state, setState] = useState<WorldState>({ kind: "loading" });
  const refresh = useCallback(async () => {
    if (!wallet) { setState({ kind: "off" }); return; }
    try {
      const r = await fetch(`/api/world?wallet=${wallet}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok || !j.configured) setState({ kind: "off" });
      else if (j.verified) setState({ kind: "verified", at: j.verifiedAt ?? null });
      else setState({ kind: "unverified", appId: j.appId, rpId: j.rpId, action: j.action, environment: j.environment });
    } catch {
      setState({ kind: "off" });
    }
  }, [wallet]);
  useEffect(() => { setState({ kind: "loading" }); refresh(); }, [refresh]);
  return { state, refresh };
}
