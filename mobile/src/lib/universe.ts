import { useMemo } from "react";
import { useApi } from "./api";
import { CRYPTO } from "./crypto-list";
import { dividendInfo, type DivInfo } from "./dividends";
import type { MarketSnapshot, SnapshotResponse } from "./types";

export type AssetKind = "stock" | "crypto";
export interface Asset {
  symbol: string; // Stoq key: xStock ticker (SPYx) or crypto symbol (SOL)
  ticker: string; // what people know it as: SPY, SOL
  name: string;
  kind: AssetKind;
  price: number | null;
  change24h: number | null; // fraction
  market?: MarketSnapshot; // xStock snapshot with multiplier, coupon fair/bid/ask
  div: DivInfo | null; // dividend facts from on chain multiplier history (stocks only)
}

type CryptoFeed = { prices: Record<string, { price: number }>; coins: Record<string, { price: number; change24h: number }> };
export type MarketStats = Record<string, { vol24: number; created: number | null }>;

/** xStock snapshots with coupon pricing (15s poll). */
export const useMarkets = () => useApi<SnapshotResponse>("/api/markets", { every: 15_000 });
/** 24h volume and listing age (10 min poll). */
export const useMarketStats = () => {
  const r = useApi<{ stats: MarketStats }>("/api/market-stats", { every: 600_000 });
  return r.data?.stats ?? {};
};

/** Every stock and crypto Stoq lists, one row each, from real feeds only. */
export function useUniverse() {
  const m = useMarkets();
  const c = useApi<CryptoFeed>("/api/crypto", { every: 30_000 });
  const assets = useMemo<Asset[]>(() => {
    const stocks: Asset[] = (m.data?.markets ?? []).map((s) => ({ symbol: s.x, ticker: s.under, name: s.name, kind: "stock", price: s.xPrice, change24h: null, market: s, div: dividendInfo(s) }));
    const majors = ["SOL", "BTC", "ETH"].map((sym) => ({ symbol: sym, ticker: sym, name: sym === "SOL" ? "Solana" : sym === "BTC" ? "Bitcoin" : "Ethereum" }));
    const coins: Asset[] = [...majors, ...CRYPTO.map((k) => ({ symbol: k.symbol, ticker: k.symbol, name: k.name }))]
      .filter((k, i, a) => a.findIndex((x) => x.symbol === k.symbol) === i)
      .map((k) => {
        const coin = c.data?.coins?.[k.symbol];
        const p = coin?.price ?? c.data?.prices?.[k.symbol]?.price ?? null;
        return { symbol: k.symbol, ticker: k.ticker, name: k.name, kind: "crypto" as const, price: p, change24h: coin?.change24h ?? null, div: null };
      });
    return [...stocks, ...coins];
  }, [m.data, c.data]);
  return { assets, markets: m.data, loading: m.loading && c.loading, error: m.error ?? c.error, refresh: async () => { await Promise.all([m.refresh(), c.refresh()]); }, refreshing: m.refreshing || c.refreshing };
}

export const fmtPrice = (p: number | null | undefined) =>
  p == null || !isFinite(p) ? "" : p >= 1 ? `$${p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$${p.toPrecision(4)}`;
export const pctSigned = (f: number | null | undefined, d = 2) => (f == null || !isFinite(f) ? "" : `${f >= 0 ? "+" : ""}${(f * 100).toFixed(d)}%`);
export const compactUsd = (v: number) => (v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}K` : `$${v.toFixed(0)}`);

/** Upcoming dividend payouts, soonest first. */
export function upcoming(assets: Asset[]) {
  return assets.filter((a) => a.div?.next).map((a) => ({ a, d: a.div as DivInfo, next: a.div!.next! })).sort((x, y) => x.next.at - y.next.at);
}
