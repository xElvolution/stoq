import { useCallback, useEffect, useState } from "react";
import { DEVNET_RPC } from "../config";
import vault from "./vault.devnet.json";

/** Stoq devnet USDC mint (from the coupon_vault deployment the web app uses). */
export const USDC_MINT: string = vault.usdcMint;

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const r = await fetch(DEVNET_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error("rpc");
  return j.result as T;
}

/** Devnet SOL and Stoq USDC balance of a wallet. Null values while loading or signed out. */
export function useDevnetBalances(owner: string | null) {
  const [sol, setSol] = useState<number | null>(null);
  const [usdc, setUsdc] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!owner) { setSol(null); setUsdc(null); return; }
    try {
      const [b, t] = await Promise.all([
        rpc<{ value: number }>("getBalance", [owner]),
        rpc<{ value: { account: { data: { parsed: { info: { tokenAmount: { uiAmount: number } } } } } }[] }>("getTokenAccountsByOwner", [owner, { mint: USDC_MINT }, { encoding: "jsonParsed" }]),
      ]);
      setSol(b.value / 1e9);
      setUsdc(t.value.reduce((s, a) => s + (a.account.data.parsed.info.tokenAmount.uiAmount ?? 0), 0));
      setError(null);
    } catch (e) {
      if (__DEV__) console.warn("[balances]", e);
      setError("Could not read your balance right now.");
    }
  }, [owner]);
  useEffect(() => { load(); const id = setInterval(load, 20_000); return () => clearInterval(id); }, [load]);
  return { sol, usdc, error, refresh: load };
}
