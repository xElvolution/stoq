"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { proofOfHuman, type IDKitResult, type RpContext } from "@worldcoin/idkit";
import { Sheet } from "@/components/v3/ui";
import { useWallet } from "@/lib/wallet";
import { linkTransaction } from "@/lib/world/link";
import type { WorldState } from "./useWorld";

const IDKitRequestWidget = dynamic(() => import("@worldcoin/idkit").then((m) => m.IDKitRequestWidget), { ssr: false });

const GENERIC = "Could not verify right now, please try again";
const b64 = (bytes: Uint8Array) => { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };

export function WorldMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" />
    </svg>
  );
}

/** Small chip for places that show who someone is. */
export function VerifiedHuman({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border border-lime/30 bg-lime/10 px-2.5 py-1 text-[12px] font-semibold text-ink ${className}`}>
      <WorldMark size={13} />Verified human
    </span>
  );
}

export default function WorldSheet({ open, onClose, state, onDone }: { open: boolean; onClose: () => void; state: WorldState; onDone: () => void }) {
  const w = useWallet();
  const addr = w.publicKey?.toBase58() ?? null;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [run, setRun] = useState<{ rp: RpContext; signedTx: string; cfg: Extract<WorldState, { kind: "unverified" }> } | null>(null);
  const [widget, setWidget] = useState(false);

  const start = async () => {
    if (!addr || !w.signTransaction || state.kind !== "unverified") return;
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/world", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "challenge", wallet: addr }) });
      const c = await r.json();
      if (!r.ok) throw new Error(c.error ?? GENERIC);
      // the wallet signs a memo that names this challenge, so only its owner can link it; it is never sent on chain
      const signed = await w.signTransaction(linkTransaction(w.publicKey!, c.rpContext.nonce));
      setRun({ rp: c.rpContext, signedTx: b64(signed.serialize()), cfg: { ...state, appId: c.appId, rpId: c.rpId, action: c.action, environment: c.environment } });
      setWidget(true);
    } catch (e) {
      console.error("[world] start failed", e);
      setErr(e instanceof Error && /already|expired|set up|reachable/i.test(e.message) ? e.message : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (result: IDKitResult) => {
    if (!run || !addr) throw new Error(GENERIC);
    const r = await fetch("/api/world", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "verify", wallet: addr, signedTx: run.signedTx, idkitResponse: result }) });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setErr(j.error ?? GENERIC);
      throw new Error(j.error ?? GENERIC);
    }
  };

  const done = () => { setRun(null); setErr(null); onClose(); };
  const verified = state.kind === "verified";
  const off = state.kind === "off";

  return (
    <>
      <Sheet open={open} onClose={done} title="Verified human">
        <div className="flex flex-col items-center text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full border border-lime/30 bg-lime/10 text-ink"><WorldMark size={26} /></span>
          <div className="mt-3 text-[17px] font-semibold text-ink">{verified ? "You are a verified human" : off ? "World ID is not on yet" : "Prove you are one person"}</div>
          <div className="mt-1 max-w-[380px] text-[13px] leading-5 text-dim">
            {verified
              ? "This wallet is linked to one World ID. Faucet claims on this wallet count as one person."
              : off
                ? "World ID is not switched on for this deployment, so nothing asks for it yet."
                : "Use the World app to confirm you are a real, unique person. Stoq keeps a one way identifier from World so one person cannot claim through many wallets. It never sees your name, face or iris."}
          </div>
          {err && <div role="alert" className="mt-3 text-[12.5px] text-down">{err}</div>}
        </div>
        {state.kind === "unverified" && (
          <button disabled={busy || !addr} onClick={start} className="btn btn-lime mt-5 h-[52px] w-full rounded-full text-[15px] disabled:opacity-40">{busy ? "Preparing…" : addr ? "Verify with World ID" : "Connect a wallet first"}</button>
        )}
        {state.kind === "unverified" && state.environment === "staging" && <div className="mt-2 text-center text-[11.5px] text-faint">Test mode: use the World simulator, not the World app.</div>}
        {(verified || off) && <button onClick={done} className="btn btn-lime mt-5 h-[52px] w-full rounded-full text-[15px]">Done</button>}
      </Sheet>
      {run && (
        <IDKitRequestWidget
          open={widget}
          onOpenChange={setWidget}
          app_id={run.cfg.appId as `app_${string}`}
          action={run.cfg.action}
          rp_context={run.rp}
          allow_legacy_proofs={true}
          environment={run.cfg.environment}
          preset={proofOfHuman({ signal: addr ?? undefined })}
          handleVerify={verify}
          onSuccess={() => { setWidget(false); setRun(null); onDone(); }}
          onError={(code) => { console.error("[world] idkit error", code); setErr((e) => e ?? GENERIC); }}
        />
      )}
    </>
  );
}
