import "server-only";
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import type { PhxAccount, PhxBook, PhxCandle, PhxClass, PhxFill, PhxMarket, PhxOrder, PhxPosition, PhxTrade } from "./types";

/**
 * Read side of the Phoenix integration: Phoenix perps on Solana mainnet, through the public REST API
 * (https://perp-api.phoenix.trade). Every call is cached briefly per process so many browsers share one
 * upstream request, and upstream failures are logged here and surfaced to the browser as one generic line.
 */
export const PHX_API = process.env.PHOENIX_API_URL || "https://perp-api.phoenix.trade";
export const PHX_RPC = process.env.SOLANA_RPC || "https://solana-rpc.publicnode.com";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const PHX_UNAVAILABLE = "Phoenix data is unavailable right now. Try again in a moment.";

export class PhxError extends Error {}

const cache = new Map<string, { at: number; v: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

async function upstream<T>(path: string): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(PHX_API + path, { headers: { accept: "application/json" }, cache: "no-store", signal: ctrl.signal });
    if (r.status === 404) throw new PhxError("not_found");
    if (!r.ok) {
      console.error("[phoenix] upstream", path, r.status, (await r.text().catch(() => "")).slice(0, 300));
      throw new PhxError(PHX_UNAVAILABLE);
    }
    return (await r.json()) as T;
  } catch (e) {
    if (e instanceof PhxError) throw e;
    console.error("[phoenix] upstream", path, e);
    throw new PhxError(PHX_UNAVAILABLE);
  } finally {
    clearTimeout(t);
  }
}

/** cached GET: serves the last good value while it is fresh, and the stale one if a refresh fails */
async function cached<T>(path: string, ttlMs: number): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return hit.v as T;
  let p = inflight.get(path) as Promise<T> | undefined;
  if (!p) {
    p = upstream<T>(path).then((v) => {
      cache.set(path, { at: Date.now(), v });
      if (cache.size > 2000) for (const [k, x] of cache) if (Date.now() - x.at > 600_000) cache.delete(k);
      return v;
    }).finally(() => inflight.delete(path));
    inflight.set(path, p);
  }
  try {
    return await p;
  } catch (e) {
    if (hit && !(e instanceof PhxError && e.message === "not_found")) return hit.v as T;
    throw e;
  }
}

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

interface RawMarket {
  symbol: string;
  marketStatus: string;
  baseLotsDecimals: number;
  takerFee: number;
  makerFee: number;
  leverageTiers: { maxLeverage: number }[];
  metadata?: { name?: string; assetClass?: string | null; logoUri?: string | null; calendar?: { nextMarketTransitionUtc?: string | null } | null } | null;
}
interface RawStats {
  symbol: string;
  mark_price: number;
  prev_day_mark_price: number;
  open_interest: number;
  day_volume_usd: number;
  current_funding_rate: number;
}

const FX = /^[A-Z]{3}(USD|JPY|EUR|GBP|CHF|CAD|AUD)$/;
const classOf = (m: RawMarket): PhxClass => {
  const c = m.metadata?.assetClass;
  if (c === "equities") return "stocks";
  if (c === "commodities") return "commodities";
  if (c === "crypto") return "crypto";
  return FX.test(m.symbol) ? "fx" : "crypto";
};

export const isSymbol = (s: string) => /^[A-Za-z0-9]{1,16}$/.test(s);

/** every live Phoenix market with its latest mark, 24h change, volume, open interest and funding */
export async function phxMarkets(): Promise<PhxMarket[]> {
  const [raw, stats] = await Promise.all([
    cached<RawMarket[]>("/v1/view/exchange/markets", 300_000),
    cached<{ markets: RawStats[] }>("/v1/markets/stats/latest", 4_000).catch(() => ({ markets: [] as RawStats[] })),
  ]);
  const by = new Map(stats.markets.map((s) => [s.symbol, s]));
  return raw.map((m) => {
    const s = by.get(m.symbol);
    const mark = num(s?.mark_price), prev = num(s?.prev_day_mark_price);
    const fundPct = num(s?.current_funding_rate);
    return {
      symbol: m.symbol,
      name: m.metadata?.name || m.symbol,
      cls: classOf(m),
      logo: m.metadata?.logoUri || null,
      active: m.marketStatus === "active",
      maxLeverage: Math.max(1, ...m.leverageTiers.map((t) => t.maxLeverage)),
      takerFee: m.takerFee,
      makerFee: m.makerFee,
      lot: 10 ** -m.baseLotsDecimals,
      mark,
      change24h: mark != null && prev ? mark / prev - 1 : null,
      volume24h: num(s?.day_volume_usd),
      oiBase: num(s?.open_interest),
      fundingHour: fundPct == null ? null : fundPct / 100,
      fundingYear: fundPct == null ? null : (fundPct / 100) * 24 * 365,
      nextSession: m.metadata?.calendar?.nextMarketTransitionUtc ?? null,
    };
  });
}

export async function phxBook(symbol: string, depth = 40): Promise<PhxBook> {
  const b = await cached<{ slot: number; bids: [number, number][]; asks: [number, number][] }>(`/v1/view/orderbook/${encodeURIComponent(symbol)}`, 1_000);
  return { slot: b.slot, bids: b.bids.slice(0, depth), asks: b.asks.slice(0, depth) };
}

export async function phxFills(symbol: string): Promise<PhxFill[]> {
  const j = await cached<{ data: { baseQty: string; price: string; timestamp: string; transactionSignature: string }[] }>(`/v1/trades/${encodeURIComponent(symbol)}/fills?limit=40`, 2_500);
  return j.data.map((f) => {
    const q = Number(f.baseQty);
    return { price: Number(f.price), size: Math.abs(q), side: q >= 0 ? "buy" as const : "sell" as const, ts: Math.floor(Date.parse(f.timestamp) / 1000), sig: f.transactionSignature };
  }).filter((f) => Number.isFinite(f.price) && Number.isFinite(f.size));
}

export const PHX_TFS = { "15m": { tf: "15m", n: 120 }, "1h": { tf: "1h", n: 120 }, "4h": { tf: "4h", n: 120 }, "1D": { tf: "1d", n: 120 } } as const;
export type PhxTf = keyof typeof PHX_TFS;

export async function phxCandles(symbol: string, tf: PhxTf): Promise<PhxCandle[]> {
  const t = PHX_TFS[tf];
  const rows = await cached<{ time: number; open: number; high: number; low: number; close: number; volumeQuote?: number; volume?: number }[]>(`/v1/candles/${encodeURIComponent(symbol)}?timeframe=${t.tf}&limit=${t.n}`, 30_000);
  return rows.map((c) => ({ ts: Math.floor(c.time / 1000), open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volumeQuote ?? c.volume ?? 0 }))
    .filter((c) => [c.open, c.high, c.low, c.close].every((x) => Number.isFinite(x) && x > 0))
    .sort((a, b) => a.ts - b.ts);
}

const usdcAta = (owner: string) => getAssociatedTokenAddressSync(new PublicKey(USDC_MINT), new PublicKey(owner), true).toBase58();

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const r = await fetch(PHX_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), cache: "no-store" });
  const j = await r.json();
  if (j.error) throw new Error(j.error.message || "rpc error");
  return j.result as T;
}

/** wallet SOL and USDC on mainnet, so the deposit and activation steps can say what is missing */
export async function walletBalances(owner: string): Promise<{ usdc: number | null; sol: number | null }> {
  const [sol, usdc] = await Promise.all([
    rpc<{ value: number }>("getBalance", [owner, { commitment: "confirmed" }]).then((r) => r.value / 1e9).catch((e) => { console.error("[phoenix] sol balance", e); return null; }),
    // the amount field of the wallet's USDC token account (u64 at byte 64); no account yet reads as zero
    rpc<{ value: { data: [string, string] } | null }>("getAccountInfo", [usdcAta(owner), { encoding: "base64", dataSlice: { offset: 64, length: 8 }, commitment: "confirmed" }])
      .then((r) => (r.value ? Number(Buffer.from(r.value.data[0], "base64").readBigUInt64LE(0)) / 1e6 : 0))
      .catch((e) => { console.error("[phoenix] usdc balance", e); return null; }),
  ]);
  return { usdc, sol };
}

interface RawState {
  snapshot: {
    capabilities: { state: string; capabilities: { placeMarketOrder?: { immediate: boolean } } };
    subaccounts: {
      subaccountIndex: number;
      collateral: string;
      positions: { symbol: string; basePositionLots: string; entryPriceUsd: string }[];
      margin: {
        effectiveCollateral: { ui: string };
        withdrawableQuoteCollateral: { ui: string };
        unrealizedPnl: { ui: string };
        portfolioValue: { ui: string };
        initialMargin: { ui: string };
        maintenanceMargin: { ui: string };
        riskTier?: string;
        positions: Record<string, { positionValue: { ui: string }; liquidationPrice: { ui: string } }>;
      };
    }[];
  };
}

/** one wallet's Phoenix account: activation state, collateral, margin, positions, resting orders and recent fills */
export async function phxAccount(authority: string): Promise<PhxAccount> {
  const enc = encodeURIComponent(authority);
  const [st, markets, wallet] = await Promise.all([
    cached<RawState>(`/v1/trader/state/${enc}`, 2_000),
    phxMarkets(),
    walletBalances(authority),
  ]);
  const state = st.snapshot.capabilities.state;
  const registered = state !== "uninitialized";
  const sub = st.snapshot.subaccounts.find((s) => s.subaccountIndex === 0);
  const ui = (v?: { ui: string }) => num(v?.ui) ?? 0;
  const mk = new Map(markets.map((m) => [m.symbol, m]));
  const positions: PhxPosition[] = (sub?.positions ?? []).map((p) => {
    const m = mk.get(p.symbol);
    const lots = Number(p.basePositionLots);
    const size = m ? lots * m.lot : 0;
    const entry = Number(p.entryPriceUsd);
    const mark = m?.mark ?? null;
    const liqRaw = num(sub?.margin.positions?.[p.symbol]?.liquidationPrice.ui);
    return { symbol: p.symbol, size, entry, mark, value: mark != null ? Math.abs(size) * mark : null, upnl: mark != null ? (mark - entry) * size : null, liq: liqRaw != null && liqRaw > 0 ? liqRaw : null };
  }).filter((p) => p.size !== 0);

  let orders: PhxOrder[] = [];
  let trades: PhxTrade[] = [];
  if (registered) {
    const [o, t] = await Promise.all([
      cached<{ data: { orderSequenceNumber: string; marketSymbol: string; side: string | number; price: string; remainingBaseQty: string; isReduceOnly?: boolean | null; placedAt?: number | string | null }[] }>(`/v1/trader/${enc}/order-history?limit=50&orderStatus=active`, 3_000).catch(() => ({ data: [] })),
      cached<{ data: { marketSymbol: string; price: string; baseLotsDelta: string; realizedPnl: string; fees: string; timestamp: string; signature: string }[] }>(`/v1/trader/${enc}/trades-history?limit=30`, 3_000).catch(() => ({ data: [] })),
    ]);
    orders = o.data.map((x) => ({
      id: x.orderSequenceNumber, symbol: x.marketSymbol,
      side: (String(x.side).toLowerCase() === "bid" || x.side === 0 || String(x.side).toLowerCase() === "buy" ? "buy" : "sell") as "buy" | "sell",
      price: Number(x.price), remaining: Number(x.remainingBaseQty), reduceOnly: !!x.isReduceOnly,
      placedAt: x.placedAt == null ? null : typeof x.placedAt === "number" ? x.placedAt : Date.parse(x.placedAt),
    }));
    trades = t.data.map((x) => ({ symbol: x.marketSymbol, price: Number(x.price), delta: Number(x.baseLotsDelta), pnl: Number(x.realizedPnl), fee: Number(x.fees), ts: Math.floor(Date.parse(x.timestamp) / 1000), sig: x.signature }));
  }
  const ec = ui(sub?.margin.effectiveCollateral), im = ui(sub?.margin.initialMargin);
  return {
    authority, state, registered,
    canTrade: !!st.snapshot.capabilities.capabilities.placeMarketOrder?.immediate,
    collateral: sub ? Number(sub.collateral) / 1e6 : 0,
    equity: ui(sub?.margin.portfolioValue),
    available: Math.max(0, ec - im),
    withdrawable: ui(sub?.margin.withdrawableQuoteCollateral),
    upnl: ui(sub?.margin.unrealizedPnl),
    initialMargin: im,
    maintenanceMargin: ui(sub?.margin.maintenanceMargin),
    riskTier: sub?.margin.riskTier ?? null,
    positions, orders, trades, wallet,
  };
}

/** drop cached reads for a wallet right after it signs something, so the next poll shows the new state */
export function forgetAccount(authority: string) {
  const enc = encodeURIComponent(authority);
  for (const k of cache.keys()) if (k.includes(enc)) cache.delete(k);
}
