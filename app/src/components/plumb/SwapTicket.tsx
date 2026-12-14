"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { PlumbRow, SwapSim } from "@/lib/plumb/types";
import { useWallet } from "@/lib/wallet";
import { QSeg, QSection } from "@/components/studio/quiet/kit";
import { gapPct, gapTone, usd } from "./format";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SIZES = [100, 1_000, 10_000];
const short = (a: string) => a.slice(0, 4) + "..." + a.slice(-4);
const qty = (n: number | null | undefined, sym: string) => (n == null ? "-" : n.toLocaleString("en-US", { maximumFractionDigits: sym === "USDC" ? 2 : n >= 100 ? 2 : 6 }) + " " + sym);

type Phase = "idle" | "running" | "done" | "error";

export function SwapTicket({ row }: { row: PlumbRow }) {
  const w = useWallet();
  const params = useSearchParams();
  const connected = w.publicKey?.toBase58() ?? null;
  const [side, setSide] = useState<"buy" | "sell">(params.get("side") === "sell" ? "sell" : "buy");
  const [size, setSize] = useState(() => { const n = Number(params.get("usd")); return Number.isFinite(n) && n >= 10 ? String(Math.floor(n)) : "1000"; });
  const [typed, setTyped] = useState(() => { const a = params.get("wallet") ?? ""; return BASE58.test(a) ? a : ""; });
  const [rawPhase, setPhase] = useState<Phase>("idle");
  const [rawRes, setRes] = useState<SwapSim | null>(null);
  const [rawErr, setErr] = useState<string | null>(null);
  const [ranKey, setRanKey] = useState("");

  const wallet = connected ?? (BASE58.test(typed.trim()) ? typed.trim() : null);
  const n = Number(size);
  const sizeOk = Number.isFinite(n) && n >= 10 && n <= 100_000;
  const blocked = row.fair == null || row.priceUsdc == null;
  // An outcome belongs to the inputs it was run with. Change the side, size or wallet and the ticket reads as fresh again.
  const key = [side, size, wallet, row.symbol].join("|");
  const same = ranKey === key;
  const phase: Phase = same ? rawPhase : "idle";
  const res = same ? rawRes : null;
  const err = same ? rawErr : null;

  const run = async () => {
    if (!wallet || !sizeOk || phase === "running") return;
    setRanKey(key); setPhase("running"); setErr(null); setRes(null);
    try {
      const r = await fetch("/api/plumb/swap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ symbol: row.symbol, side, usd: n, wallet }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Plumb could not run that simulation right now. Try again in a minute.");
      setRes(j as SwapSim);
      setPhase("done");
    } catch (e) {
      setErr(e instanceof Error && e.message ? e.message : "Plumb could not run that simulation right now. Try again in a minute.");
      setPhase("error");
    }
  };

  const hint = blocked ? "No fresh price for this token yet" : !wallet ? "Add a wallet to simulate from" : !sizeOk ? "Pick a size from $10 to $100,000" : null;

  return (
    <QSection title="Swap ticket" aside="Simulation only. Nothing is signed or sent.">
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,380px)_1fr]">
        <div className="rounded-[24px] bg-surface px-4 py-4">
          <QSeg id="plumb-side" value={side} onPick={setSide} items={[{ id: "buy" as const, label: "Buy " + row.symbol }, { id: "sell" as const, label: "Sell " + row.symbol }]} />
          <label className="mt-4 block text-[12.5px] text-dim" htmlFor="plumb-size">Size in USD</label>
          <div className="mt-1.5 flex h-12 items-center gap-1 rounded-full bg-surface-2 px-4">
            <span className="text-dim">$</span>
            <input id="plumb-size" inputMode="decimal" value={size} onChange={(e) => setSize(e.target.value.replace(/[^0-9.]/g, ""))} className="fig w-full bg-transparent text-[17px] font-medium text-ink outline-none" />
          </div>
          <div className="mt-2 flex gap-2">
            {SIZES.map((s) => (
              <button key={s} type="button" aria-pressed={n === s} onClick={() => setSize(String(s))} className={"fig h-9 flex-1 rounded-full text-[13.5px] font-medium " + (n === s ? "bg-ink text-bg" : "bg-surface-3 text-dim")}>{"$" + s.toLocaleString("en-US")}</button>
            ))}
          </div>
          <div className="mt-4 text-[12.5px] text-dim">Simulate from</div>
          {connected ? (
            <div className="mt-1.5 flex h-11 items-center rounded-full bg-surface-2 px-4 text-[14px] text-ink">Connected wallet <span className="fig ml-2 text-dim">{short(connected)}</span></div>
          ) : (
            <>
              <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Paste a Solana address" aria-label="Wallet to simulate from" autoCapitalize="off" autoCorrect="off" spellCheck={false} className="fig mt-1.5 h-11 w-full rounded-full bg-surface-2 px-4 text-[14px] text-ink outline-none placeholder:text-faint" />
              <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[12px] text-faint">
                <span>Or connect a wallet to use it.</span>
                <button type="button" onClick={() => w.openConnect()} className="font-medium text-ink underline underline-offset-2">Connect</button>
              </div>
            </>
          )}
          <button type="button" onClick={run} disabled={!!hint || phase === "running"} className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-ink text-[15px] font-semibold text-bg disabled:opacity-40">
            {phase === "running" ? "Simulating" : hint ?? "Simulate " + side + " of " + usd(n, 0)}
          </button>
          <p className="mt-3 text-[12px] leading-relaxed text-faint">One tap asks Jupiter for a route, builds the real transaction for this wallet and runs it through the Solana simulator. The transaction is not signed and is never sent.</p>
        </div>
        <Result row={row} side={side} phase={phase} res={res} err={err} />
      </div>
    </QSection>
  );
}

type StepState = "idle" | "run" | "ok" | "bad";

function Step({ n, title, sub, state }: { n: number; title: string; sub: string; state: StepState }) {
  const tone = state === "ok" ? "bg-up/15 text-up" : state === "bad" ? "bg-down/15 text-down" : state === "run" ? "bg-ink text-bg" : "bg-surface-3 text-dim";
  return (
    <li className="flex items-start gap-3">
      <span className={"fig mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold " + tone + (state === "run" ? " animate-pulse" : "")} aria-hidden>{state === "ok" ? "\u2713" : state === "bad" ? "!" : n}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-ink">{title}</span>
        <span className="block text-[12.5px] leading-snug text-dim">{sub}</span>
      </span>
    </li>
  );
}

function Result({ row, side, phase, res, err }: { row: PlumbRow; side: "buy" | "sell"; phase: Phase; res: SwapSim | null; err: string | null }) {
  const q = res?.quote ?? null;
  const sim = res?.simulation ?? null;
  const s1: StepState = phase === "running" ? "run" : q ? "ok" : res ? "bad" : "idle";
  const s2: StepState = phase === "running" ? "run" : res?.build ? "ok" : res && q ? "bad" : "idle";
  const s3: StepState = phase === "running" ? "run" : sim?.ran ? (sim.ok ? "ok" : "bad") : res && res.build ? "bad" : "idle";
  return (
    <div className="rounded-[24px] bg-surface px-4 py-4">
      <ul className="space-y-3.5" aria-live="polite">
        <Step n={1} state={s1} title="Jupiter quote" sub={q ? q.route + (q.impactPct != null ? ", price impact " + (q.impactPct * 100).toFixed(3) + "%" : "") : "Best route at this size, 0.5% slippage."} />
        <Step n={2} state={s2} title="Transaction built" sub={res?.build ? res.build.bytes + " bytes, " + res.build.instructions + " instructions, " + res.build.accounts + " accounts. Unsigned." : "The unsigned swap for the wallet."} />
        <Step n={3} state={s3} title="Simulated on Solana" sub={sim?.ran ? (sim.ok ? "Passed using " + (sim.unitsConsumed ?? 0).toLocaleString("en-US") + " compute units." : "Solana rejected it. Reason below.") : "Run against the current chain state, signatures off."} />
      </ul>

      {phase === "error" && <div role="alert" className="mt-4 rounded-[16px] bg-down/10 px-4 py-3 text-[13.5px] text-down">{err}</div>}
      {res && !q && sim?.message && <div role="alert" className="mt-4 rounded-[16px] bg-down/10 px-4 py-3 text-[13.5px] text-down">{sim.message}</div>}
      {res && q && !sim?.ran && sim?.message && <div role="alert" className="mt-4 rounded-[16px] bg-down/10 px-4 py-3 text-[13.5px] text-down">{sim.message}</div>}
      {res && sim?.ran && !sim.ok && sim.message && <div role="alert" className="mt-4 rounded-[16px] bg-down/10 px-4 py-3 text-[13.5px] text-down">{sim.message}</div>}

      {res && q ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className={"inline-flex h-7 items-center rounded-full px-3 text-[12.5px] font-semibold " + (sim?.ok ? "bg-up/15 text-up" : "bg-surface-3 text-dim")}>{sim?.ok ? "Simulation passed" : "Quote only"}</span>
            <span className="inline-flex h-7 items-center rounded-full bg-surface-3 px-3 text-[12.5px] font-medium text-ink">Simulated, not sent. Nothing was signed.</span>
          </div>
          <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
            <Fact k="You pay" v={qty(q.inAmount, q.inSymbol)} />
            <Fact k={sim?.ok ? "You receive (simulated)" : "You receive (quoted)"} v={qty(sim?.ok && sim.receive != null ? sim.receive : q.outAmount, q.outSymbol)} />
            <Fact k="Least you get at 0.5% slippage" v={qty(q.minOut, q.outSymbol)} />
            <Fact k={"Average price per " + row.symbol} v={usd(q.avgPrice)} />
            <Fact k="Against fair value" v={<span className={gapTone(side === "buy" ? q.gap : -q.gap)}>{gapPct(q.gap)}</span>} sub={"Fair value " + usd(q.fair)} />
            <Fact k="Priority fee" v={res.build?.priorityFeeLamports != null ? res.build.priorityFeeLamports.toLocaleString("en-US") + " lamports" : "-"} />
          </dl>
        </>
      ) : phase === "idle" || phase === "running" ? (
        <p className="mt-4 text-[12.5px] leading-relaxed text-faint">{phase === "running" ? "Quoting, building and simulating. This takes a few seconds." : "Pick a side and size, then simulate. The result shows what the swap would pay and whether Solana accepts it."}</p>
      ) : null}
    </div>
  );
}

function Fact({ k, v, sub }: { k: string; v: React.ReactNode; sub?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line py-2.5">
      <dt className="text-[13px] text-dim">{k}{sub && <span className="block text-[11.5px] text-faint">{sub}</span>}</dt>
      <dd className="fig text-right text-[13.5px] font-medium text-ink">{v}</dd>
    </div>
  );
}
