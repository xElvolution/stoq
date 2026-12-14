"use client";

import { useState } from "react";
import type { Grade, PlumbRow, SessionInfo } from "@/lib/plumb/types";
import { GRADE_TONE, GRADE_WORD } from "./format";

export function TokenLogo({ row, size = 32 }: { row: Pick<PlumbRow, "image" | "symbol">; size?: number }) {
  const [bad, setBad] = useState(false);
  if (row.image && !bad) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={row.image} alt="" width={size} height={size} onError={() => setBad(true)} className="shrink-0 rounded-full bg-surface-3 object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-surface-3 text-[11px] font-semibold text-dim" style={{ width: size, height: size }} aria-hidden>
      {row.symbol.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function GradeChip({ grade, word = false }: { grade: Grade | null; word?: boolean }) {
  if (!grade) return <span className="inline-flex h-6 items-center rounded-full bg-surface-3 px-2 text-[11.5px] font-medium text-faint">No grade</span>;
  return (
    <span className={"inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11.5px] font-semibold " + GRADE_TONE[grade]} title={"Grade " + grade + ": " + GRADE_WORD[grade]}>
      {grade}
      {word && <span className="font-medium">{GRADE_WORD[grade]}</span>}
    </span>
  );
}

export function SessionBadge({ session, onDark = false }: { session: SessionInfo; onDark?: boolean }) {
  const open = session.session === "open";
  const dot = open ? "bg-up" : session.session === "closed" ? (onDark ? "bg-white/40" : "bg-faint") : "bg-warn";
  return (
    <span className={"inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium " + (onDark ? "bg-white/10 text-white/80" : "bg-surface-3 text-ink")}>
      <span className={"h-1.5 w-1.5 rounded-full " + dot} aria-hidden />
      {session.label}
    </span>
  );
}

export function PriceSource({ row }: { row: Pick<PlumbRow, "priceSource"> }) {
  if (!row.priceSource) return null;
  return (
    <span className="text-[11px] text-faint" title={row.priceSource === "route" ? "Mid of a real $1,000 buy and sell route on Jupiter" : "Last trade price of the deepest pool, from GeckoTerminal"}>
      {row.priceSource === "route" ? "route mid" : "pool"}
    </span>
  );
}

/** Attribution as the Coingecko API terms ask: next to the data, with the logo and a link. */
export function Attribution() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-dim">
      <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-ink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/plumb/cg.png" alt="" width={18} height={18} className="h-[18px] w-[18px]" />
        Data provided by CoinGecko
      </a>
      <a href="https://www.geckoterminal.com/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-ink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/plumb/gt.png" alt="" width={18} height={18} className="h-[18px] w-[18px] rounded-[5px]" />
        On-chain data provided by GeckoTerminal
      </a>
      <a href="https://jup.ag/" target="_blank" rel="noreferrer" className="hover:text-ink">Routes priced by Jupiter</a>
    </div>
  );
}
