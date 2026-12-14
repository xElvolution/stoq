import "server-only";
import { usSession } from "@/lib/hours";
import { MARKETS } from "@/lib/markets";
import { fetchPyth } from "@/lib/server-data";
import { BOARD_SIZE, EXCHANGES, buildRows, plumbState, quoteLegs } from "./engine";
import { RPC_LABEL, USDC, cg, cgLabel, logUpstream, onchain, onchainLabel } from "./sources";
import type { AssetPayload, ExecLeg, PlumbRow, Receipt } from "./types";

// Per-asset reads that are too heavy for the board: a size ladder of real routes, hourly pool closes,
// the same stock on other issuers and chains, and a Pyth cross-check where Stoq already reads the feed.

export const LADDER = [100, 1_000, 10_000, 50_000];
const LADDER_TTL = 2 * 60_000;
const CANDLE_TTL = 10 * 60_000;
const CHAINS_TTL = 6 * 3600_000;

type Ladder = { at: number; legs: { sizeUsd: number; buy: ExecLeg | null; sell: ExecLeg | null }[] };
type Cache = {
  ladder: Record<string, Ladder>;
  ladderBusy: Record<string, boolean>;
  candles: Record<string, { at: number; pool: string; rows: { t: number; c: number }[] }>;
  chains: Record<string, { at: number; rows: AssetPayload["otherChains"] }>;
};
const G = globalThis as unknown as { __plumbAsset?: Cache };
const C = (G.__plumbAsset ??= { ladder: {}, ladderBusy: {}, candles: {}, chains: {} });

const CHAIN_NAMES: Record<string, string> = {
  solana: "Solana", ethereum: "Ethereum", "binance-smart-chain": "BNB Chain", "arbitrum-one": "Arbitrum", tron: "Tron", ink: "Ink",
  "the-open-network": "TON", mantle: "Mantle", "x-layer": "X Layer", hyperliquid: "Hyperliquid", base: "Base", "polygon-pos": "Polygon",
  "morph-l2": "Morph", hyperevm: "HyperEVM", robinhood: "Robinhood Chain", monad: "Monad", pharos: "Pharos", avalanche: "Avalanche", "optimistic-ethereum": "Optimism", sui: "Sui", aptos: "Aptos", "plume-network": "Plume",
};

export function findRow(symbol: string): PlumbRow | null {
  const s = plumbState();
  const want = symbol.toLowerCase();
  const rows = buildRows(s);
  return rows.find((r) => r.symbol.toLowerCase() === want) ?? rows.find((r) => r.mint === symbol) ?? null;
}

function refreshLadder(row: PlumbRow) {
  if (C.ladderBusy[row.mint] || row.fair == null || row.priceUsdc == null || row.decimals == null) return;
  const s = plumbState();
  const item = s.catalog.find((c) => c.mint === row.mint);
  if (!item) return;
  C.ladderBusy[row.mint] = true;
  const fair = row.fair, px = row.priceUsdc, dec = row.decimals;
  (async () => {
    const legs: Ladder["legs"] = [];
    for (const size of LADDER) legs.push({ sizeUsd: size, ...(await quoteLegs(item, fair, dec, px, size)) });
    C.ladder[row.mint] = { at: Date.now(), legs };
  })()
    .catch((e) => logUpstream("ladder " + row.symbol, e))
    .finally(() => { C.ladderBusy[row.mint] = false; });
}

async function candlesFor(row: PlumbRow) {
  const pool = row.pool?.address;
  if (!pool) return [];
  const hit = C.candles[row.mint];
  if (hit && hit.pool === pool && Date.now() - hit.at < CANDLE_TTL) return hit.rows;
  try {
    const j = (await onchain("/networks/solana/pools/" + pool + "/ohlcv/hour?aggregate=1&limit=168&currency=usd&token=base")) as { data?: { attributes?: { ohlcv_list?: number[][] } } };
    const usdc = plumbState().usdcUsd ?? 1;
    const rows = (j.data?.attributes?.ohlcv_list ?? [])
      .map((k) => ({ t: k[0] * 1000, c: k[4] / usdc }))
      .filter((k) => Number.isFinite(k.c) && k.c > 0)
      .sort((a, b) => a.t - b.t);
    C.candles[row.mint] = { at: Date.now(), pool, rows };
    return rows;
  } catch (e) {
    logUpstream("candles " + row.symbol, e);
    return hit?.rows ?? [];
  }
}

async function chainsFor(row: PlumbRow) {
  const hit = C.chains[row.rwaId];
  if (hit && Date.now() - hit.at < CHAINS_TTL) return hit.rows;
  try {
    const j = (await cg("/rwas/" + row.rwaId + "?tokens=true")) as { tokens?: { symbol?: string; platforms?: Record<string, string>; issuer_details?: { name?: string } }[] };
    const rows = (j.tokens ?? [])
      .map((t) => ({
        issuer: t.issuer_details?.name ?? "Unknown issuer",
        symbol: String(t.symbol ?? "").toUpperCase(),
        chains: Object.keys(t.platforms ?? {}).map((k) => CHAIN_NAMES[k] ?? k.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")),
      }))
      .filter((t) => t.chains.length)
      .sort((a, b) => b.chains.length - a.chains.length);
    C.chains[row.rwaId] = { at: Date.now(), rows };
    return rows;
  } catch (e) {
    logUpstream("chains " + row.rwaId, e);
    return hit?.rows ?? [];
  }
}

async function pythFor(row: PlumbRow) {
  const m = MARKETS.find((x) => x.under.toUpperCase() === row.rwaSymbol.toUpperCase());
  if (!m || row.ref == null) return null;
  try {
    const r = await fetchPyth([m.equityFeed]);
    const p = r.prices[m.equityFeed];
    // the cross-check only counts when the feed published in the last 15 minutes
    if (!p || !(p.price > 0) || Date.now() - p.publish * 1000 > 15 * 60_000) return null;
    return { price: p.price, publish: p.publish * 1000, diffBps: (row.ref / p.price - 1) * 10_000 };
  } catch (e) {
    logUpstream("pyth " + row.symbol, e);
    return null;
  }
}

const fmt = (n: number | null | undefined, d = 4) => (n == null ? "-" : n.toFixed(d));

function receiptsFor(row: PlumbRow, pyth: AssetPayload["pyth"], hasCandles: boolean): Receipt[] {
  const used = row.venues.filter((v) => v.used);
  const ex = [...new Set(used.map((v) => v.exchangeId))];
  const out: Receipt[] = [
    {
      what: "Reference price",
      source: "Coingecko derivatives",
      endpoint: ex.map((id) => cgLabel("/derivatives/exchanges/" + id + "?include_tickers=all")).join("\n") || cgLabel("/derivatives/exchanges/{id}?include_tickers=all"),
      at: row.refAt,
      sample: used.map((v) => v.exchange + " " + v.symbol + " index " + fmt(v.index)).join(", ") + " -> median " + fmt(row.ref),
    },
    {
      what: "Share multiplier",
      source: "Solana mainnet, Token-2022 mint",
      endpoint: RPC_LABEL + " [" + row.mint + "]",
      at: row.multAt,
      sample: "scaledUiAmountConfig multiplier " + fmt(row.multiplier, 8) + (row.nextMultiplier != null ? ", next " + fmt(row.nextMultiplier, 8) : ""),
    },
    {
      what: "Pool price",
      source: "GeckoTerminal onchain",
      endpoint: onchainLabel("/networks/solana/tokens/multi/" + row.mint + "?include=top_pools"),
      at: row.pool ? row.priceAt : null,
      sample: "price_usd " + fmt(row.priceUsd) + " / USDC " + fmt(row.usdcUsd, 6) + " = " + fmt(row.poolPriceUsdc) + " USDC" + (row.pool ? ", top pool " + row.pool.name + " on " + row.pool.dex : ""),
    },
    {
      what: "USDC in USD",
      source: "GeckoTerminal onchain",
      endpoint: onchainLabel("/simple/networks/solana/token_price/" + USDC),
      at: row.priceAt,
      sample: "USDC " + fmt(row.usdcUsd, 6),
    },
  ];
  if (row.buy || row.sell) {
    out.push({
      what: "Executable price at $" + BOARD_SIZE.toLocaleString("en-US"),
      source: "Jupiter route quote",
      endpoint: "lite-api.jup.ag/swap/v1/quote (USDC <-> " + row.symbol + ", ExactIn, 0.5% slippage)",
      at: row.buy?.at ?? row.sell?.at ?? null,
      sample: "buy avg " + fmt(row.buy?.avgPrice) + " via " + (row.buy?.route ?? "-") + ", sell avg " + fmt(row.sell?.avgPrice) + " via " + (row.sell?.route ?? "-"),
    });
  }
  if (hasCandles && row.pool) out.push({ what: "Hourly pool closes", source: "GeckoTerminal onchain", endpoint: onchainLabel("/networks/solana/pools/" + row.pool.address + "/ohlcv/hour?aggregate=1&limit=168"), at: null, sample: "168 hourly candles, close in USD divided by USDC" });
  out.push({ what: "Same stock elsewhere", source: "Coingecko RWA", endpoint: cgLabel("/rwas/" + row.rwaId + "?tokens=true"), at: null, sample: "every issuer token for " + row.rwaName });
  if (pyth) out.push({ what: "Cross-check", source: "Pyth equity feed", endpoint: "Pyth price account for " + row.rwaSymbol.toUpperCase() + " on Solana", at: pyth.publish, sample: "Pyth " + fmt(pyth.price) + " vs median " + fmt(row.ref) + " = " + pyth.diffBps.toFixed(1) + " bps" });
  return out;
}

export async function getAsset(symbol: string): Promise<AssetPayload | null> {
  const row = findRow(symbol);
  if (!row) return null;
  const s = plumbState();
  const lad = C.ladder[row.mint];
  if (!lad || Date.now() - lad.at > LADDER_TTL) refreshLadder(row);
  const [candles, otherChains, pyth] = await Promise.all([candlesFor(row), chainsFor(row), pythFor(row)]);
  const all = buildRows(s);
  const siblings = all
    .filter((r) => r.rwaId === row.rwaId && r.mint !== row.mint)
    .map((r) => ({ mint: r.mint, symbol: r.symbol, issuer: r.issuer, priceUsdc: r.priceUsdc, gap: r.gap, reserveUsd: r.pool?.reserveUsd ?? null, onBoard: true }));
  return {
    at: Date.now(),
    row,
    session: usSession(),
    ladder: lad?.legs ?? [],
    ladderAt: lad?.at ?? null,
    ladderPending: !!C.ladderBusy[row.mint],
    siblings,
    otherChains,
    history: s.history[row.mint] ?? [],
    candles,
    pyth,
    receipts: receiptsFor(row, pyth, candles.length > 0),
    exchanges: EXCHANGES.map((e) => e.name),
  };
}
