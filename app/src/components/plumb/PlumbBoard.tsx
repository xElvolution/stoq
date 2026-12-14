"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { BoardPayload, PlumbRow } from "@/lib/plumb/types";
import { QChips, QEmpty, QError, QHero, QLoading, QPage, QRisks, QSection } from "@/components/studio/quiet/kit";
import { usePlumbBoard } from "./usePlumb";
import { PlumbNav } from "./PlumbNav";
import { Attribution, GradeChip, PriceSource, SessionBadge, TokenLogo } from "./parts";
import { ago, compactUsd, gapPct, gapTone, mult, usd } from "./format";

type View = "liquid" | "priced" | "all";
type IssuerF = "all" | "xStocks" | "Ondo";
type Sort = "pool" | "gap" | "grade" | "az";
const LIQUID = 10_000;
const GRADE_ORDER = { A: 0, B: 1, C: 2, D: 3 } as const;

const href = (r: PlumbRow) => "/app/plumb/" + encodeURIComponent(r.symbol);
const scaled = (r: PlumbRow) => r.multiplier != null && Math.abs(r.multiplier - 1) > 1e-6;

export function PlumbBoard() {
  const { data, error, loading, reload } = usePlumbBoard();
  const [view, setView] = useState<View>("liquid");
  const [issuer, setIssuer] = useState<IssuerF>("all");
  const [sort, setSort] = useState<Sort>("pool");
  const [q, setQ] = useState("");

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const counts = useMemo(() => ({
    liquid: rows.filter((r) => r.gap != null && (r.pool?.reserveUsd ?? 0) >= LIQUID).length,
    priced: rows.filter((r) => r.gap != null).length,
    all: rows.length,
  }), [rows]);
  const needle = q.trim().toLowerCase();
  const shown = useMemo(() => rows
    .filter((r) => (view === "all" ? true : view === "priced" ? r.gap != null : r.gap != null && (r.pool?.reserveUsd ?? 0) >= LIQUID))
    .filter((r) => issuer === "all" || r.issuer === issuer)
    .filter((r) => !needle || r.symbol.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle) || r.rwaName.toLowerCase().includes(needle))
    .sort((a, b) => {
      if (sort === "az") return a.symbol.localeCompare(b.symbol);
      if (sort === "gap") return Math.abs(b.gap ?? -1) - Math.abs(a.gap ?? -1);
      if (sort === "grade") return (a.grade ? GRADE_ORDER[a.grade] : 9) - (b.grade ? GRADE_ORDER[b.grade] : 9) || (b.pool?.reserveUsd ?? -1) - (a.pool?.reserveUsd ?? -1);
      return (b.pool?.reserveUsd ?? -1) - (a.pool?.reserveUsd ?? -1);
    }), [rows, view, issuer, needle, sort]);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const stale = data && error ? Math.max(1, Math.round((now - data.at) / 60_000)) : null;

  return (
    <QPage
      wide
      title="Plumb"
      info={
        <>
          <p>Plumb measures the real gap between a tokenized stock on Solana and the stock behind it.</p>
          <p>The reference is the median index price of the same stock across perpetual venues, read from Coingecko. Each token is then scaled by its share multiplier, read straight from the Solana mint, because a token can represent more or less than one share after dividends and splits. The Solana price is the mid of a real $1,000 buy and sell route on Jupiter, or the last pool price from GeckoTerminal when no route is fresh.</p>
          <p>Every number links to the call it came from on the token page.</p>
        </>
      }
    >
      <PlumbNav />
      {loading && !data && <QLoading label="Loading Plumb" />}
      {!data && !loading && error && <QError label="Plumb" title="Prices are unavailable" message={error} />}
      {data && (data.warming && rows.length === 0 ? <Warming /> : (
        <>
          <Hero data={data} stale={stale} onRetry={() => reload()} />
          <Highlights rows={rows} />
          <div className="space-y-1.5">
            <div className="flex flex-col gap-1.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
              <QChips scroll value={view} onPick={setView} items={[
                { id: "liquid" as View, label: "Liquid " + counts.liquid },
                { id: "priced" as View, label: "Priced " + counts.priced },
                { id: "all" as View, label: "All " + counts.all },
              ]} />
              <QChips scroll value={issuer} onPick={setIssuer} items={[
                { id: "all" as IssuerF, label: "Every issuer" },
                { id: "xStocks" as IssuerF, label: "xStocks" },
                { id: "Ondo" as IssuerF, label: "Ondo" },
              ]} />
            </div>
            <div className="flex flex-col gap-1.5 lg:flex-row lg:items-center lg:gap-4">
              <QChips scroll value={sort} onPick={setSort} items={[
                { id: "pool" as Sort, label: "Pool size" },
                { id: "gap" as Sort, label: "Largest gap" },
                { id: "grade" as Sort, label: "Grade" },
                { id: "az" as Sort, label: "A to Z" },
              ]} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a stock or token" aria-label="Search a stock or token" className="h-10 w-full rounded-full bg-surface px-4 text-[14px] text-ink outline-none placeholder:text-faint lg:max-w-[320px] lg:flex-1" />
            </div>
          </div>
          {shown.length ? (
            <>
              <div className="q-group overflow-hidden rounded-[24px] bg-surface lg:hidden">{shown.map((r) => <MobileRow key={r.mint} r={r} />)}</div>
              <DesktopTable rows={shown} size={data.boardSizeUsd} />
            </>
          ) : (
            <QEmpty title="Nothing here" message={needle ? "No token matches that search." : "No token in this view yet. Try All."} />
          )}
          <Method data={data} />
          <QRisks>
            <p>A token is not a share. It is a claim issued by xStocks or Ondo, and it can be paused, frozen or redeemed under the issuer terms.</p>
            <p>Outside US market hours the reference keeps moving on perpetual venues while the stock does not trade, so gaps are wider and graded lower.</p>
            <p>Thin pools move a lot on size. The board prices $1,000. Open a token to see $100 to $50,000.</p>
            <p>A multiplier change can be scheduled on the mint. Plumb applies it at the effective time and flags tokens with one pending.</p>
          </QRisks>
          <Attribution />
        </>
      ))}
    </QPage>
  );
}

function Warming() {
  return (
    <div className="rounded-[24px] bg-surface px-5 py-6">
      <div className="text-[15px] font-semibold text-ink">Reading the venues</div>
      <div className="mt-1 text-[13px] text-dim">Plumb is pulling references, share multipliers and Solana prices. This takes under a minute after a restart.</div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full w-1/3 animate-pulse rounded-full bg-ink/40" /></div>
    </div>
  );
}

function Hero({ data, stale, onRetry }: { data: BoardPayload; stale: number | null; onRetry: () => void }) {
  const s = data.stats;
  return (
    <div className="space-y-3">
      <QHero
        dense
        label="Median real gap, liquid tokens"
        aside={<SessionBadge session={data.session} onDark />}
        figure={<span className="fig">{s.medianAbsGap != null ? (s.medianAbsGap * 100).toFixed(2) + "%" : "-"}</span>}
        sentence={
          stale
            ? "Showing the board from " + stale + " min ago. The last refresh did not respond."
            : "Naive math reads " + (s.medianAbsNaive != null ? (s.medianAbsNaive * 100).toFixed(2) + "%" : "-") + ". Plumb corrects each share multiplier and prices a real $" + data.boardSizeUsd.toLocaleString("en-US") + " route."
        }
      />
      {stale && <button type="button" onClick={onRetry} className="text-[13px] font-medium text-ink underline underline-offset-2">Try again</button>}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat k="Tokens tracked" v={String(s.tokens)} sub="xStocks and Ondo" />
        <Stat k="Priced on Solana" v={String(s.withPrice)} sub={s.withRef + " with a live reference"} />
        <Stat k="Reference venues" v={String(s.venues)} sub="Perpetual index prices" />
        <Stat k="Board updated" v={ago(data.at)} sub={data.recorderSince ? "Recording since " + new Date(data.recorderSince).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "Recorder starting"} />
      </div>
    </div>
  );
}

function Stat({ k, v, sub }: { k: string; v: string; sub: string }) {
  return (
    <div className="rounded-[20px] bg-surface px-4 py-3">
      <div className="text-[12.5px] text-dim">{k}</div>
      <div className="fig mt-1 text-[22px] font-semibold leading-none text-ink">{v}</div>
      <div className="mt-1.5 truncate text-[12px] text-faint">{sub}</div>
    </div>
  );
}

function Highlights({ rows }: { rows: PlumbRow[] }) {
  const good = rows.filter((r) => r.gap != null && (r.grade === "A" || r.grade === "B") && (r.pool?.reserveUsd ?? 0) >= LIQUID);
  const discount = [...good].filter((r) => (r.gap ?? 0) < 0).sort((a, b) => (a.gap ?? 0) - (b.gap ?? 0)).slice(0, 3);
  const premium = [...good].filter((r) => (r.gap ?? 0) > 0).sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0)).slice(0, 3);
  const lies = rows
    .filter((r) => r.gap != null && r.gapNaive != null && (r.pool?.reserveUsd ?? 0) >= LIQUID && scaled(r))
    .sort((a, b) => Math.abs(b.gapNaive! - b.gap!) - Math.abs(a.gapNaive! - a.gap!))
    .slice(0, 3);
  if (!good.length && !lies.length) return null;
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <Card title="Deepest discount" note="Grade A or B, liquid" rows={discount} />
      <Card title="Highest premium" note="Grade A or B, liquid" rows={premium} />
      <Card title="What naive math misses" note="Gap with the multiplier, and without it struck out" rows={lies} naive />
    </div>
  );
}

function Card({ title, note, rows, naive = false }: { title: string; note: string; rows: PlumbRow[]; naive?: boolean }) {
  return (
    <div className="rounded-[24px] bg-surface px-4 pb-2 pt-3.5">
      <div className="text-[14px] font-semibold text-ink">{title}</div>
      <div className="truncate text-[11.5px] text-faint">{note}</div>
      <div className="mt-1.5">
        {rows.length ? rows.map((r) => (
          <Link key={r.mint} href={href(r)} className="flex min-h-[48px] items-center gap-2.5 border-b border-line py-1.5 last:border-0">
            <TokenLogo row={r} size={26} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-semibold text-ink">{r.symbol}</div>
              <div className="truncate text-[11.5px] text-dim">{naive ? "multiplier " + mult(r.multiplier) : r.rwaName}</div>
            </div>
            {naive ? (
              <div className="text-right">
                <div className={"fig text-[13.5px] font-semibold " + gapTone(r.gap)}>{gapPct(r.gap)}</div>
                <div className="fig text-[11.5px] text-faint line-through">{gapPct(r.gapNaive)}</div>
              </div>
            ) : (
              <div className={"fig text-[13.5px] font-semibold " + gapTone(r.gap)}>{gapPct(r.gap)}</div>
            )}
          </Link>
        )) : <div className="py-3 text-[13px] text-dim">Nothing qualifies right now.</div>}
      </div>
    </div>
  );
}

function MobileRow({ r }: { r: PlumbRow }) {
  return (
    <Link href={href(r)} className="flex min-h-[60px] items-center gap-3 border-b border-line px-3 py-2 last:border-0 active:bg-surface-2">
      <TokenLogo row={r} size={34} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold text-ink">{r.symbol}</span>
          <GradeChip grade={r.grade} />
        </div>
        <div className="truncate text-[11.5px] text-dim">
          {r.issuer} · {r.pool ? compactUsd(r.pool.reserveUsd) + " pool" : "No Solana pool"}{scaled(r) ? " · " + mult(r.multiplier) : ""}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className={"fig text-[14px] font-semibold " + gapTone(r.gap)}>{gapPct(r.gap)}</div>
        <div className="fig text-[11.5px] text-faint">{r.gapNaive != null && scaled(r) ? "naive " + gapPct(r.gapNaive) : r.ref != null ? usd(r.priceUsdc) : "No reference"}</div>
      </div>
    </Link>
  );
}

function DesktopTable({ rows, size }: { rows: PlumbRow[]; size: number }) {
  const th = "px-3 py-3 text-right font-medium whitespace-nowrap";
  const td = "fig px-3 py-2.5 text-right whitespace-nowrap";
  const sizeLabel = "$" + (size >= 1000 ? size / 1000 + "k" : String(size));
  return (
    <div className="hidden overflow-hidden rounded-[24px] bg-surface lg:block">
      <table className="w-full text-left text-[13.5px]">
        <thead className="bg-surface text-[12px] text-dim">
          <tr className="border-b border-line">
            <th className="px-4 py-3 font-medium">Token</th>
            <th className={th}>Reference</th>
            <th className={th}>Multiplier</th>
            <th className={th}>Fair value</th>
            <th className={th}>Solana price</th>
            <th className={th}>Real gap</th>
            <th className={th}>Naive gap</th>
            <th className={th}>Buy {sizeLabel}</th>
            <th className={th}>Sell {sizeLabel}</th>
            <th className={th}>Pool</th>
            <th className="px-4 py-3 text-right font-medium">Grade</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.mint} className="border-b border-line last:border-0 hover:bg-surface-2">
              <td className="px-4 py-2">
                <Link href={href(r)} className="flex items-center gap-2.5">
                  <TokenLogo row={r} size={28} />
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">{r.symbol}</span>
                    <span className="block max-w-[180px] truncate text-[11.5px] text-dim">{r.rwaName} · {r.issuer}</span>
                  </span>
                </Link>
              </td>
              <td className={td + " text-ink"}>
                {usd(r.ref)}
                <span className="block text-[11px] text-faint">{r.venues.filter((v) => v.used).length} venues</span>
              </td>
              <td className={td + (scaled(r) ? " text-ink" : " text-faint")}>
                {mult(r.multiplier)}
                {r.nextMultiplier != null && <span className="block text-[11px] text-warn">change pending</span>}
              </td>
              <td className={td + " text-ink"}>{usd(r.fair)}</td>
              <td className={td + " text-ink"}>
                {usd(r.priceUsdc)}
                <span className="block"><PriceSource row={r} /></span>
              </td>
              <td className={td + " font-semibold " + gapTone(r.gap)}>{gapPct(r.gap)}</td>
              <td className={td + " text-faint"}>{gapPct(r.gapNaive)}</td>
              <td className={td + " " + gapTone(r.buy?.gap)}>{r.buy ? gapPct(r.buy.gap) : <span className="text-faint">-</span>}</td>
              <td className={td + " " + gapTone(r.sell?.gap)}>{r.sell ? gapPct(r.sell.gap) : <span className="text-faint">-</span>}</td>
              <td className={td + " text-ink"}>
                {compactUsd(r.pool?.reserveUsd)}
                <span className="block text-[11px] text-faint">{r.pool ? compactUsd(r.pool.volume24h) + " 24h" : "no pool"}</span>
              </td>
              <td className="px-4 py-2 text-right"><GradeChip grade={r.grade} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Method({ data }: { data: BoardPayload }) {
  const steps: [string, string][] = [
    ["Reference", "Median index price of the same stock on " + data.stats.venues + " perpetual venues from Coingecko. A venue more than 1.5% from the median, or quiet for 20 minutes, is set aside."],
    ["Multiplier", "Each Token-2022 mint carries a share multiplier that grows with dividends and jumps on splits. Plumb reads it from Solana every 10 minutes."],
    ["Solana price", "The mid of a real $" + data.boardSizeUsd.toLocaleString("en-US") + " buy and sell route on Jupiter, or the last GeckoTerminal pool price when no route is fresh. Priced in USDC."],
    ["Grade", "A to D from venue agreement, then lowered for closed markets, stale data, pools under $25k and pending multiplier changes."],
  ];
  return (
    <QSection title="How Plumb measures" aside={data.source.coingecko === "pro" ? "Coingecko Pro API" : "Coingecko public API"}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(([k, v], i) => (
          <div key={k} className="rounded-[20px] bg-surface px-4 py-3.5">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-ink"><span className="fig grid h-6 w-6 place-items-center rounded-full bg-surface-3 text-[12px]">{i + 1}</span>{k}</div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-dim">{v}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[13px] text-dim">Real gap = Solana price / (reference x multiplier) - 1. Naive gap skips the multiplier.</p>
    </QSection>
  );
}
