"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PhxMarket } from "@/lib/phoenix/types";

let once: Promise<PhxMarket[]> | null = null;
const loadOnce = () => (once ??= fetch("/api/phoenix?op=markets").then((r) => (r.ok ? r.json() : { markets: [] })).then((j) => j.markets as PhxMarket[]).catch(() => { once = null; return []; }));

/** a small "trade it on Phoenix" link for a Stoq market that Phoenix also lists (AAPLx maps to AAPL) */
export function PhoenixLink({ symbol }: { symbol: string }) {
  const [m, setM] = useState<PhxMarket | null>(null);
  const base = symbol.replace(/x$/, "");
  useEffect(() => {
    let dead = false;
    loadOnce().then((xs) => { if (!dead) setM(xs.find((x) => x.symbol === base && x.active) ?? null); });
    return () => { dead = true; };
  }, [base]);
  if (!m) return null;
  return (
    <Link href={`/app/phoenix?m=${m.symbol}`} className="ap-chip inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[12px] font-semibold" aria-label={`Trade ${m.symbol} on Phoenix`}>
      <svg width="11" height="11" viewBox="0 0 10 10" aria-hidden><path d="M5 0.5c1.6 2 3.8 3.1 3.8 5.4A3.8 3.8 0 0 1 5 9.5a3.8 3.8 0 0 1-3.8-3.6C1.2 4 2.6 3 3.3 1.6c.4 1.1 1 1.6 1.7 1.8C5.2 2.4 5.1 1.4 5 .5z" fill="currentColor" /></svg>
      Phoenix ›
    </Link>
  );
}
