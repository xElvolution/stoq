"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { WalletHolding, WalletPayload } from "@/lib/plumb/types";
import { useWallet } from "@/lib/wallet";
import { QError, QHero, QLoading, QPage, QRisks } from "@/components/studio/quiet/kit";
import { usePlumbWallet } from "./usePlumb";
import { PlumbNav } from "./PlumbNav";
import { Attribution, GradeChip, SessionBadge, TokenLogo } from "./parts";
import { ago, gapPct, gapTone, mult, usd } from "./format";

const short = (a: string) => a.slice(0, 4) + "..." + a.slice(-4);
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const qty = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 6 });
const signedUsd = (n: number) => (n > 0 ? "+" : n < 0 ? "-" : "") + usd(Math.abs(n));

export function PlumbWallet() {
  const w = useWallet();
  const router = useRouter();
  const params = useSearchParams();
  const lookup = params.get("address");
  const connected = w.publicKey?.toBase58() ?? null;
  const address = lookup && BASE58.test(lookup) ? lookup : connected;
  const viewingOther = !!lookup && lookup !== connected;
  const { data, error, loading } = usePlumbWallet(address);
  const [typed, setTyped] = useState("");
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); }, [typed]);

  const go = () => {
    const v = typed.trim();
    if (!BASE58.test(v)) { setBad(true); return; }
    router.push("/app/plumb/wallet?address=" + v);
  };

  return (
    <QPage
      wide
      title="Plumb"
      info={
        <>
          <p>Your xStocks and Ondo tokens, each with its live gap to fair value.</p>
          <p>Value at fair is tokens held times fair value, which is the reference price times the share multiplier. Value at Solana price is what the same tokens are worth at the price Plumb reads on Solana today. The difference is the gap, in dollars.</p>
          <p>Plumb reads token accounts straight from Solana. Nothing is signed or sent from this page.</p>
        </>
      }
    >
      <PlumbNav />
      {!address ? (
        <Start typed={typed} setTyped={setTyped} bad={bad} go={go} onConnect={() => w.openConnect()} connecting={w.connecting} />
      ) : loading && !data ? (
        <QLoading label="Reading the wallet" />
      ) : !data ? (
        <QError label="Wallet" title="This wallet did not load" message={error ?? "Try again in a minute."} />
      ) : (
        <Holdings d={data} viewingOther={viewingOther} connected={connected} typed={typed} setTyped={setTyped} bad={bad} go={go} />
      )}
      <QRisks>
        <p>Balances come from each token&apos;s associated token account. A token held in a different kind of account will not appear here.</p>
        <p>Value at Solana price uses the last pool or route price. A thin pool can pay less than that price when you sell.</p>
      </QRisks>
      <Attribution />
    </QPage>
  );
}

function Start({ typed, setTyped, bad, go, onConnect, connecting }: { typed: string; setTyped: (s: string) => void; bad: boolean; go: () => void; onConnect: () => void; connecting: boolean }) {
  return (
    <div className="grid gap-3 lg:grid-cols-[1.15fr_1fr]">
      <div className="rounded-[24px] bg-surface px-5 py-5">
        <div className="text-[19px] font-semibold tracking-[-0.02em] text-ink">See what your tokens are really worth</div>
        <p className="mt-1.5 text-[14px] leading-relaxed text-dim">Connect a wallet and Plumb lists every xStocks and Ondo token in it, with the gap to fair value and what the position is worth at fair value.</p>
        <ul className="mt-4 space-y-2.5 text-[13.5px] text-ink">
          {[
            ["Value at fair", "Tokens held times reference price times the share multiplier."],
            ["Live gap per token", "Each token against the stock, graded A to D."],
            ["Read only", "Plumb reads token accounts from Solana. It never asks you to sign."],
          ].map(([k, v]) => (
            <li key={k} className="flex gap-3"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-ink/40" aria-hidden /><span><span className="font-semibold">{k}.</span> <span className="text-dim">{v}</span></span></li>
          ))}
        </ul>
      </div>
      <div className="rounded-[24px] bg-surface px-5 py-5">
        <button type="button" onClick={onConnect} disabled={connecting} className="flex h-12 w-full items-center justify-center rounded-full bg-ink text-[15px] font-semibold text-bg disabled:opacity-50">{connecting ? "Connecting" : "Connect wallet"}</button>
        <div className="my-4 flex items-center gap-3 text-[12px] text-faint"><span className="h-px flex-1 bg-line" />or look up any address<span className="h-px flex-1 bg-line" /></div>
        <Lookup typed={typed} setTyped={setTyped} bad={bad} go={go} />
      </div>
    </div>
  );
}

function Lookup({ typed, setTyped, bad, go }: { typed: string; setTyped: (s: string) => void; bad: boolean; go: () => void }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); go(); }} className="space-y-1.5">
      <div className="flex gap-2">
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Paste a Solana address" aria-label="Solana wallet address" autoCapitalize="off" autoCorrect="off" spellCheck={false} className="fig h-11 min-w-0 flex-1 rounded-full bg-surface-2 px-4 text-[14px] text-ink outline-none placeholder:text-faint" />
        <button type="submit" className="h-11 shrink-0 rounded-full bg-surface-3 px-5 text-[14px] font-semibold text-ink">Look up</button>
      </div>
      {bad && <div role="alert" className="px-2 text-[12.5px] text-down">That is not a Solana address.</div>}
    </form>
  );
}

function Holdings({ d, viewingOther, connected, typed, setTyped, bad, go }: { d: WalletPayload; viewingOther: boolean; connected: string | null; typed: string; setTyped: (s: string) => void; bad: boolean; go: () => void }) {
  const t = d.totals;
  const hs = d.holdings;
  const top = hs[0];
  const diffWord = t.diff > 0 ? "above" : "below";
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-dim">
        <span className="rounded-full bg-surface-3 px-3 py-1.5 text-ink">{viewingOther ? "Looking up" : "Your wallet"} <span className="fig font-medium">{short(d.owner)}</span></span>
        <span>Read {ago(d.at)}. Scanned {d.scanned} Plumb tokens.</span>
        {viewingOther && <Link href="/app/plumb/wallet" className="font-medium text-ink underline underline-offset-2">{connected ? "Back to my wallet" : "Look up another"}</Link>}
      </div>

      <QHero
        dense
        label="Value at fair"
        aside={<SessionBadge session={d.session} onDark />}
        figure={<span className="fig">{usd(t.valueFair)}</span>}
        sentence={
          hs.length
            ? t.priced > 0
              ? "At Solana prices the same tokens are worth " + usd(t.valueMarket) + ", " + usd(Math.abs(t.diff)) + " " + diffWord + " fair value."
              : "No Solana price is available for these tokens right now."
            : "No xStocks or Ondo tokens above one cent in this wallet."
        }
      />

      {hs.length > 0 && (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Stat k="Positions" v={String(hs.length)} sub={d.dust ? d.dust + " under a cent not listed" : "xStocks and Ondo"} />
          <Stat k="Largest position" v={top.symbol} sub={t.valueFair > 0 && top.valueFair != null ? Math.round((top.valueFair / t.valueFair) * 100) + "% of value at fair" : "Held"} />
          <Stat k="At Solana price" v={usd(t.valueMarket)} sub={t.unpriced ? t.unpriced + " without a price" : "Route or pool price"} />
          <Stat k="Gap in dollars" v={signedUsd(t.diff)} sub={t.diff > 0 ? "Worth more than fair" : t.diff < 0 ? "Worth less than fair" : "At fair value"} />
        </div>
      )}

      {hs.length > 0 ? (
        <>
          <div className="q-group overflow-hidden rounded-[24px] bg-surface lg:hidden">{hs.map((h) => <MobileRow key={h.mint} h={h} />)}</div>
          <DesktopTable hs={hs} owner={d.owner} />
        </>
      ) : (
        <div className="rounded-[24px] bg-surface px-5 py-5">
          <div className="text-[15px] font-semibold text-ink">Nothing to show here</div>
          <p className="mt-1 text-[13px] text-dim">This wallet holds no xStocks or Ondo token worth a cent or more{d.dust ? " (" + d.dust + " smaller balances were skipped)" : ""}. Browse the board to see what is trading.</p>
          <Link href="/app/plumb" className="mt-3 inline-flex h-10 items-center rounded-full bg-surface-3 px-4 text-[14px] font-semibold text-ink">Open the board</Link>
        </div>
      )}

      {(viewingOther || !connected) && (
        <div className="rounded-[24px] bg-surface px-5 py-4">
          <div className="mb-2 text-[14px] font-semibold text-ink">Look up another wallet</div>
          <Lookup typed={typed} setTyped={setTyped} bad={bad} go={go} />
        </div>
      )}
    </>
  );
}

function Stat({ k, v, sub }: { k: string; v: string; sub: string }) {
  return (
    <div className="rounded-[20px] bg-surface px-4 py-3">
      <div className="text-[12.5px] text-dim">{k}</div>
      <div className="fig mt-1 truncate text-[22px] font-semibold leading-none text-ink">{v}</div>
      <div className="mt-1.5 truncate text-[12px] text-faint">{sub}</div>
    </div>
  );
}

const ticket = (h: WalletHolding, owner: string) => "/app/plumb/" + encodeURIComponent(h.symbol) + "?side=sell&usd=" + Math.max(10, Math.floor(h.valueMarket ?? h.valueFair ?? 10)) + "&wallet=" + owner;

function MobileRow({ h }: { h: WalletHolding }) {
  return (
    <Link href={"/app/plumb/" + encodeURIComponent(h.symbol)} className="flex min-h-[64px] items-center gap-3 border-b border-line px-3 py-2.5 last:border-0 active:bg-surface-2">
      <TokenLogo row={h} size={34} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold text-ink">{h.symbol}</span>
          <GradeChip grade={h.grade} />
        </div>
        <div className="fig truncate text-[11.5px] text-dim">{qty(h.amount)} tokens{h.multiplier != null && Math.abs(h.multiplier - 1) > 1e-6 ? " = " + qty(h.shares) + " shares" : ""}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="fig text-[14px] font-semibold text-ink">{usd(h.valueFair)}</div>
        <div className={"fig text-[11.5px] " + gapTone(h.gap)}>{gapPct(h.gap)} gap</div>
      </div>
    </Link>
  );
}

function DesktopTable({ hs, owner }: { hs: WalletHolding[]; owner: string }) {
  const th = "px-3 py-3 text-right font-medium whitespace-nowrap";
  const td = "fig px-3 py-2.5 text-right whitespace-nowrap";
  return (
    <div className="hidden overflow-hidden rounded-[24px] bg-surface lg:block">
      <table className="w-full text-left text-[13.5px]">
        <thead className="bg-surface text-[12px] text-dim">
          <tr className="border-b border-line">
            <th className="px-4 py-3 font-medium">Token</th>
            <th className={th}>Held</th>
            <th className={th}>Shares</th>
            <th className={th}>Fair value</th>
            <th className={th}>Solana price</th>
            <th className={th}>Real gap</th>
            <th className={th}>Value at fair</th>
            <th className={th}>At Solana price</th>
            <th className={th}>Grade</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {hs.map((h) => (
            <tr key={h.mint} className="border-b border-line last:border-0 hover:bg-surface-2">
              <td className="px-4 py-2">
                <Link href={"/app/plumb/" + encodeURIComponent(h.symbol)} className="flex items-center gap-2.5">
                  <TokenLogo row={h} size={28} />
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">{h.symbol}</span>
                    <span className="block max-w-[170px] truncate text-[11.5px] text-dim">{h.rwaName} · {h.issuer}</span>
                  </span>
                </Link>
              </td>
              <td className={td + " text-ink"}>{qty(h.amount)}</td>
              <td className={td + " text-ink"}>
                {qty(h.shares)}
                {h.multiplier != null && Math.abs(h.multiplier - 1) > 1e-6 && <span className="block text-[11px] text-faint">{mult(h.multiplier)}</span>}
              </td>
              <td className={td + " text-ink"}>{usd(h.fair)}</td>
              <td className={td + " text-ink"}>{usd(h.priceUsdc)}<span className="block text-[11px] text-faint">{h.priceSource === "route" ? "route mid" : h.priceSource === "pool" ? "pool" : "no price"}</span></td>
              <td className={td + " font-semibold " + gapTone(h.gap)}>{gapPct(h.gap)}</td>
              <td className={td + " font-semibold text-ink"}>{usd(h.valueFair)}</td>
              <td className={td + " text-ink"}>{usd(h.valueMarket)}{h.diff != null && <span className={"block text-[11px] " + gapTone(h.gap)}>{signedUsd(h.diff)}</span>}</td>
              <td className="px-3 py-2 text-right"><GradeChip grade={h.grade} /></td>
              <td className="px-4 py-2 text-right"><Link href={ticket(h, owner)} className="text-[13px] font-medium text-ink underline underline-offset-2">Simulate sell</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
