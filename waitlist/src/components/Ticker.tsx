"use client";
import { useEffect, useState } from "react";

interface Quote { sym: string; name: string; price: number; publish: number }

const fmt = (p: number) => p >= 1000 ? p.toLocaleString("en-US", { maximumFractionDigits: 0 }) : p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Real Pyth prints for the xStocks Stoq lists, read from Solana mainnet. Hidden when the read fails, never filled in. */
export default function Ticker() {
  const [items, setItems] = useState<Quote[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/prices", { cache: "no-store" });
        const j = (await r.json()) as { items: Quote[]; at: number | null };
        if (alive && j.items?.length) { setItems(j.items); setAt(j.at); }
      } catch { /* keep the last good prints */ }
    };
    load();
    const a = setInterval(() => document.visibilityState === "visible" && load(), 20000);
    const b = setInterval(() => tick((n) => n + 1), 1000);
    return () => { alive = false; clearInterval(a); clearInterval(b); };
  }, []);
  if (items.length < 3) return null;
  const last = Math.max(...items.map((q) => q.publish));
  const ago = at ? Math.max(0, Math.round(Date.now() / 1000 - last)) : null;
  const row = (dupe: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={dupe}>
      {items.map((q) => (
        <li key={q.sym} className="flex items-center gap-2.5 px-5 sm:px-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/tokens/${q.sym}.png`} alt="" width={22} height={22} className="h-[22px] w-[22px] rounded-full" loading="lazy" />
          <span className="text-[14px] font-bold text-ink">{q.sym}</span>
          <span className="mono tnum text-[13px] text-ink-2">${fmt(q.price)}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Live prices from Pyth" className="border-y border-line">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-0 sm:flex-row sm:items-center">
        <div className="flex shrink-0 items-center justify-between gap-3 border-line px-5 pt-4 sm:justify-start sm:border-r sm:py-4 sm:pl-8 sm:pr-6">
          <span className="inline-flex items-center gap-2 text-[13px] font-bold text-ink"><span className="live-dot" aria-hidden /> Live on Pyth</span>
          <span className="mono text-[11px] text-dim">{ago === null ? "" : ago < 5 ? "just now" : ago < 120 ? `${ago}s ago` : `${Math.round(ago / 60)}m ago`}</span>
        </div>
        <div className="marquee relative min-w-0 flex-1 overflow-hidden py-4">
          <div className="marquee-track flex w-max" style={{ ["--dur" as string]: `${items.length * 5}s` }}>{row(false)}{row(true)}</div>
        </div>
      </div>
    </section>
  );
}
