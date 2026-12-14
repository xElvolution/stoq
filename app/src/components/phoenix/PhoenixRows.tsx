"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { chgTone } from "@/lib/pct";
import { Info } from "@/components/v3/ui";
import { EmptyArt } from "@/components/ui/EmptyArt";
import { MD_COLS_7, PctPill, fmtPct, fmtPrice } from "@/components/ui/MarketList";
import { fmtCompact } from "@/components/perps/parts";
import type { PhxMarket } from "@/lib/phoenix/types";
import { PHX_GENERIC, usePhxMarkets } from "./usePhoenix";
import { PhoenixTag, PhxLogo } from "./PhoenixTerminal";

export type PhxChip = "all" | "stocks" | "crypto" | "gainers" | "losers";

function applyChip(xs: PhxMarket[], c: PhxChip) {
  const live = xs.filter((m) => m.active && m.mark != null);
  if (c === "stocks") return live.filter((m) => m.cls === "stocks").sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));
  if (c === "crypto") return live.filter((m) => m.cls === "crypto").sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));
  if (c === "gainers") return live.filter((m) => (m.change24h ?? 0) > 0).sort((a, b) => b.change24h! - a.change24h!);
  if (c === "losers") return live.filter((m) => (m.change24h ?? 0) < 0).sort((a, b) => a.change24h! - b.change24h!);
  return live.sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));
}

/** Markets tab: every live Phoenix perp market (stocks, crypto, commodities, FX) with live marks from Phoenix */
export function PhoenixRows({ chip, onReset }: { chip: PhxChip; onReset: () => void }) {
  const { data, error } = usePhxMarkets();
  if (!data) return error ? <p className="px-4 py-10 text-center text-[13px] text-dim">{PHX_GENERIC}</p> : <div className="space-y-2 p-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-surface-2" />)}</div>;
  const rows = applyChip(data, chip);
  return (
    <div>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 pb-2.5 text-[12px] text-dim">
        <span className="flex min-w-0 items-center gap-2"><PhoenixTag /><span className="truncate">{data.filter((m) => m.active).length} perp markets, onchain order books on Solana</span></span>
        <Info title="About Phoenix" size={13} compact><p>Phoenix is a perpetuals exchange on Solana by Ellipsis Labs. Prices, volume, funding and open interest come live from Phoenix. Trades you place here are signed by your wallet and settle on Phoenix.</p></Info>
      </div>
      <div className={`hidden ${MD_COLS_7} gap-x-3 border-b border-line px-4 py-2 text-[11px] font-medium text-faint md:grid`}>
        <span>Name</span>
        <span className="text-right">Mark</span>
        <span className="text-center">24h</span>
        <span className="text-right">24h volume</span>
        <span className="text-right">Funding / 1h</span>
        <span className="text-right">Open interest</span>
        <span />
      </div>
      {rows.map((m, i) => {
        const oi = m.oiBase != null && m.mark != null ? m.oiBase * m.mark : null;
        return (
          <motion.div key={m.symbol} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 20) * 0.02 }}>
            <Link href={`/app/phoenix?m=${m.symbol}`} className={`group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-3 py-3 last:border-0 hover:bg-surface-2/60 ${MD_COLS_7} md:gap-x-3 md:px-4`}>
              <span className="flex min-w-0 items-center gap-3">
                <PhxLogo m={m} size={40} />
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-[15px] font-semibold leading-5 tracking-[-0.015em] text-ink">{m.symbol}-PERP</span>
                    <span className="inline-flex h-4 shrink-0 items-center rounded-full bg-surface-3 px-1.5 font-sans text-[10px] font-medium leading-none text-dim">{m.maxLeverage}x</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] leading-4 text-dim">{m.name}</span>
                </span>
              </span>
              <span className="fig hidden whitespace-nowrap text-right text-[14px] font-medium text-ink md:block">{fmtPrice(m.mark)}</span>
              <span className="fig whitespace-nowrap text-right md:hidden">
                <span className="block text-[15px] font-medium leading-5 text-ink">{fmtPrice(m.mark)}</span>
                <span className="flex items-center justify-end gap-1.5 text-[11.5px] leading-4">
                  <span className={m.change24h == null ? "text-faint" : chgTone(m.change24h)}>{m.change24h == null ? "" : fmtPct(m.change24h)}</span>
                  <span className="text-faint">Vol {fmtCompact(m.volume24h)}</span>
                </span>
              </span>
              <span className="hidden justify-self-center md:block"><PctPill v={m.change24h} /></span>
              <span className="num fig hidden whitespace-nowrap text-right text-[13px] font-medium text-ink md:block">{m.volume24h != null ? fmtCompact(m.volume24h) : <span className="text-faint">None</span>}</span>
              <span className="num hidden text-right text-[12px] md:block">{m.fundingHour != null ? <span className={m.fundingHour >= 0 ? "text-up" : "text-down"}>{(m.fundingHour * 100).toFixed(4)}%</span> : <span className="text-faint">None</span>}</span>
              <span className="num fig hidden whitespace-nowrap text-right text-[13px] font-medium text-ink md:block">{oi != null ? fmtCompact(oi) : <span className="text-faint">None</span>}</span>
              <span aria-hidden className="hidden justify-self-end text-[18px] text-faint group-hover:text-ink md:block">›</span>
            </Link>
          </motion.div>
        );
      })}
      {rows.length === 0 && <EmptyArt title="No Phoenix markets match" line="Try another filter to see every market." cta="Show all" onCta={onReset} />}
    </div>
  );
}
