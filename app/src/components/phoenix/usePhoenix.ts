"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Connection, VersionedTransaction } from "@solana/web3.js";
import { useWallet } from "@/lib/wallet";
import { MAINNET_RPC_URL } from "@/lib/network";
import type { PhxAccount, PhxBook, PhxCandle, PhxFill, PhxMarket } from "@/lib/phoenix/types";

export const PHX_GENERIC = "Phoenix data is unavailable right now. Try again in a moment.";

/** polls a JSON endpoint while the tab is visible; keeps the last good value on a failed refresh */
function usePoll<T>(url: string | null, ms: number, pick: (j: unknown) => T): { data: T | null; error: boolean; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [nonce, setNonce] = useState(0);
  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    setData(null);
    setError(false);
  }, [url]);
  useEffect(() => {
    if (!url) return;
    let dead = false;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const j = await r.json();
        if (!dead) { setData(pickRef.current(j)); setError(false); }
      } catch {
        if (!dead) setError(true);
      }
    };
    load();
    const id = setInterval(load, ms);
    return () => { dead = true; clearInterval(id); };
  }, [url, ms, nonce]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, reload };
}

export const usePhxMarkets = () => usePoll<PhxMarket[]>("/api/phoenix?op=markets", 5_000, (j) => (j as { markets: PhxMarket[] }).markets);

export const usePhxMarket = (symbol: string) =>
  usePoll<{ book: PhxBook; fills: PhxFill[] }>(symbol ? `/api/phoenix?op=market&symbol=${encodeURIComponent(symbol)}` : null, 2_000, (j) => j as { book: PhxBook; fills: PhxFill[] });

export const usePhxCandles = (symbol: string, tf: string) =>
  usePoll<PhxCandle[]>(symbol ? `/api/phoenix?op=candles&symbol=${encodeURIComponent(symbol)}&tf=${tf}` : null, 60_000, (j) => (j as { candles: PhxCandle[] }).candles);

export const usePhxAccount = (wallet: string | null) =>
  usePoll<PhxAccount>(wallet ? `/api/phoenix?op=account&wallet=${wallet}` : null, 5_000, (j) => (j as { account: PhxAccount }).account);

let conn: Connection | null = null;
const mainnet = () => (conn ??= new Connection(MAINNET_RPC_URL, "confirmed"));

/** short, plain reason for a failed wallet or chain step; raw RPC text stays in the console */
export function phxErrorText(e: unknown): string {
  const s = e instanceof Error ? e.message : String(e);
  console.error("[phoenix]", e);
  if (/reject|denied|cancel|declined/i.test(s)) return "You cancelled the request in your wallet.";
  if (/insufficient lamports|insufficient funds for (fee|rent)|0x1\b|AccountNotFound|no record of a prior credit/i.test(s)) return "Your wallet needs a little more SOL for network fees.";
  if (/blockhash|expired|block height exceeded/i.test(s)) return "The network took too long to confirm. Nothing was charged, try again.";
  if (/connect a wallet/i.test(s)) return "Connect a wallet first.";
  if (/minimum size/i.test(s)) return "The size is below this market's minimum.";
  return "Phoenix did not accept this transaction. Nothing was charged. Try again in a moment.";
}

/** asks the server to build a Phoenix transaction, has the connected wallet sign it, sends it to mainnet and waits for confirmation */
export function usePhxSend() {
  const w = useWallet();
  return useCallback(async (body: Record<string, unknown>): Promise<string> => {
    const wallet = w.publicKey?.toBase58();
    if (!wallet || !w.signTransaction) throw new Error("Connect a wallet first");
    const r = await fetch("/api/phoenix", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, wallet }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.transaction) throw new Error(j.error || PHX_GENERIC);
    const tx = VersionedTransaction.deserialize(Buffer.from(j.transaction, "base64"));
    const signed = await w.signTransaction(tx, { chain: "solana:mainnet" });
    let sig: string;
    if (body.op === "register") {
      // Phoenix adds its onboarder signature and sends the activation itself
      const s = await fetch("/api/phoenix", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "register-send", wallet, transaction: Buffer.from(signed.serialize()).toString("base64") }) });
      const sj = await s.json().catch(() => ({}));
      if (!s.ok || !sj.signature) throw new Error(sj.error || PHX_GENERIC);
      sig = sj.signature;
    } else {
      sig = await mainnet().sendRawTransaction(signed.serialize(), { skipPreflight: false, maxRetries: 3 });
    }
    const res = await mainnet().confirmTransaction({ signature: sig, blockhash: tx.message.recentBlockhash, lastValidBlockHeight: Number(j.lastValidBlockHeight) }, "confirmed");
    if (res.value.err) throw new Error("transaction failed: " + JSON.stringify(res.value.err));
    fetch("/api/phoenix", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "refresh", wallet }) }).catch(() => {});
    return sig;
  }, [w]);
}
