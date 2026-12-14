import "server-only";
import fs from "node:fs";
import path from "node:path";
import { usSession } from "@/lib/hours";
import { aggregateReference, effectiveMultiplier, execFromQuote, gapOf, grade, median } from "./math";
import { CG_MODE, ONCHAIN_MODE, USDC, cg, jupQuote, logUpstream, onchain, routeLabel, rpc } from "./sources";
import type { BoardPayload, ExecLeg, Flags, HistoryPoint, Issuer, PlumbRow, PoolInfo, Venue } from "./types";

// ---------- state ----------

type CatalogItem = { mint: string; symbol: string; name: string; issuer: Issuer; issuerId: string; coinId: string; rwaId: string; rwaName: string; rwaSymbol: string; assetType: string; image: string | null };
type MintInfo = { decimals: number; multiplier: number; next: number; nextAt: number; flags: Flags; raw: string; at: number };
type OnchainInfo = { priceUsd: number; pool: PoolInfo | null; at: number; raw: string };
type QuoteInfo = { buy: ExecLeg | null; sell: ExecLeg | null; at: number };

type State = {
  catalog: CatalogItem[];
  catalogAt: number;
  venues: Record<string, Venue[]>; // by rwa id
  venuesAt: number;
  venueRaw: Record<string, string>; // "exchangeId|symbol" -> compact json of the ticker
  mints: Record<string, MintInfo>;
  mintsAt: number;
  onchain: Record<string, OnchainInfo>;
  usdcUsd: number | null;
  onchainAt: number;
  quotes: Record<string, QuoteInfo>;
  history: Record<string, HistoryPoint[]>;
  recorderSince: number | null;
  recordedAt: number;
};

const ISSUERS: { id: string; issuer: Issuer; suffix: string }[] = [
  { id: "xstocks-ecosystem", issuer: "xStocks", suffix: "x" },
  { id: "ondo-tokenized-assets", issuer: "Ondo", suffix: "on" },
];
export const EXCHANGES: { id: string; name: string }[] = [
  { id: "hyperliquid", name: "Hyperliquid" },
  { id: "binance_futures", name: "Binance" },
  { id: "okex_swap", name: "OKX" },
  { id: "bybit", name: "Bybit" },
  { id: "gate_futures", name: "Gate" },
  { id: "bitget_futures", name: "Bitget" },
];
export const BOARD_SIZE = 1_000;
const LIQUID_FOR_QUOTES = 10_000;
const HISTORY_CAP = 2_016; // 7 days at 5 minutes

const DIR = process.env.COUPON_CACHE_DIR || "/tmp";
const FILE = path.join(DIR, "plumb-state.json");

const G = globalThis as unknown as { __plumb?: { s: State; started: boolean; busy: Record<string, boolean>; lastSave: number } };

function fresh(): State {
  return { catalog: [], catalogAt: 0, venues: {}, venuesAt: 0, venueRaw: {}, mints: {}, mintsAt: 0, onchain: {}, usdcUsd: null, onchainAt: 0, quotes: {}, history: {}, recorderSince: null, recordedAt: 0 };
}

function load(): State {
  try {
    const j = JSON.parse(fs.readFileSync(FILE, "utf8")) as Partial<State>;
    // live prices and quotes are never restored from disk; only slow-moving facts and the recorded history are
    return { ...fresh(), catalog: j.catalog ?? [], catalogAt: j.catalogAt ?? 0, mints: j.mints ?? {}, mintsAt: j.mintsAt ?? 0, history: j.history ?? {}, recorderSince: j.recorderSince ?? null };
  } catch {
    return fresh();
  }
}

function save(s: State) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    const tmp = FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify({ catalog: s.catalog, catalogAt: s.catalogAt, mints: s.mints, mintsAt: s.mintsAt, history: s.history, recorderSince: s.recorderSince }));
    fs.renameSync(tmp, FILE);
  } catch (e) { logUpstream("save", e); }
}

function g() {
  if (!G.__plumb) G.__plumb = { s: load(), started: false, busy: {}, lastSave: 0 };
  return G.__plumb;
}

const num = (x: unknown): number | null => {
  const n = typeof x === "number" ? x : typeof x === "string" && x.trim() !== "" ? Number(x) : NaN;
  return Number.isFinite(n) ? n : null;
};

// ---------- jobs ----------

type IssuerToken = { id: string; symbol: string; name: string; platforms: Record<string, string> };
type RwaMarket = { id: string; symbol: string; name: string; asset_type: string; image?: string | null };

async function jobCatalog(s: State) {
  const out: CatalogItem[] = [];
  for (const iss of ISSUERS) {
    const detail = (await cg(`/rwas/issuers/${iss.id}`)) as { tokens?: IssuerToken[] };
    const rwas: RwaMarket[] = [];
    for (const type of ["stock", "etf"]) {
      for (let page = 1; page <= 3; page++) {
        const rows = (await cg(`/rwas/markets?issuer=${iss.id}&asset_type=${type}&per_page=250&page=${page}`)) as RwaMarket[];
        if (!Array.isArray(rows)) break;
        rwas.push(...rows.map((r) => ({ ...r, asset_type: r.asset_type ?? type })));
        if (rows.length < 250) break;
      }
    }
    const bySym = new Map(rwas.map((r) => [r.symbol.toLowerCase(), r]));
    for (const t of detail.tokens ?? []) {
      const mint = t.platforms?.solana;
      if (!mint) continue;
      const sym = t.symbol.toLowerCase();
      if (!sym.endsWith(iss.suffix)) continue;
      const r = bySym.get(sym.slice(0, -iss.suffix.length));
      if (!r) continue;
      // the token name must carry the asset name, so a symbol collision can never pair the wrong company
      const head = r.name.toLowerCase().split(/[\s(]/)[0];
      if (!t.name.toLowerCase().includes(head)) continue;
      const display = iss.issuer === "xStocks" ? r.symbol.toUpperCase() + "x" : r.symbol.toUpperCase() + "on";
      out.push({ mint, symbol: display, name: t.name, issuer: iss.issuer, issuerId: iss.id, coinId: t.id, rwaId: r.id, rwaName: r.name, rwaSymbol: r.symbol.toUpperCase(), assetType: r.asset_type, image: typeof r.image === "string" ? r.image : null });
    }
  }
  if (out.length) { s.catalog = out; s.catalogAt = Date.now(); }
}

type ExTicker = { symbol: string; rwa_id: string | null; coin_id: string | null; contract_type?: string; last?: number; index?: number; funding_rate?: number; open_interest_usd?: number; last_traded?: number; expired_at?: unknown };

async function jobVenues(s: State) {
  const by: Record<string, Venue[]> = {};
  const raw: Record<string, string> = {};
  let ok = 0;
  for (const ex of EXCHANGES) {
    try {
      const d = (await cg(`/derivatives/exchanges/${ex.id}?include_tickers=all`)) as { tickers?: ExTicker[] };
      ok++;
      for (const t of d.tickers ?? []) {
        // only perps on the stock itself; a perp on a token (coin_id set) would price the token against itself
        if (!t.rwa_id || t.coin_id || t.contract_type !== "perpetual" || t.expired_at) continue;
        const index = num(t.index);
        if (!index || index <= 0) continue;
        (by[t.rwa_id] ??= []).push({ exchange: ex.name, exchangeId: ex.id, symbol: t.symbol, index, last: num(t.last), funding: num(t.funding_rate), oiUsd: num(t.open_interest_usd), lastTraded: num(t.last_traded) ?? 0, used: false, note: null });
        raw[`${ex.id}|${t.symbol}`] = JSON.stringify({ symbol: t.symbol, rwa_id: t.rwa_id, coin_id: t.coin_id, contract_type: t.contract_type, last: t.last, index: t.index, funding_rate: t.funding_rate, open_interest_usd: t.open_interest_usd, last_traded: t.last_traded });
      }
    } catch (e) { logUpstream(`venues ${ex.id}`, e); }
  }
  if (ok) { s.venues = by; s.venueRaw = raw; s.venuesAt = Date.now(); }
}

const covered = (s: State) => s.catalog.filter((c) => s.venues[c.rwaId]?.length);

type ParsedMint = { decimals: number; mintAuthority: string | null; freezeAuthority: string | null; extensions?: { extension: string; state: Record<string, unknown> }[] };

async function jobMints(s: State) {
  const mints = covered(s).map((c) => c.mint);
  for (let i = 0; i < mints.length; i += 10) {
    const part = mints.slice(i, i + 10);
    try {
      const r = await rpc<{ value: ({ owner: string; data: { parsed?: { info?: ParsedMint } } } | null)[] }>("getMultipleAccounts", [part, { encoding: "jsonParsed" }]);
      r.value.forEach((v, k) => {
        const info = v?.data?.parsed?.info;
        if (!info) return;
        const ext = Object.fromEntries((info.extensions ?? []).map((e) => [e.extension, e.state]));
        const sc = ext.scaledUiAmountConfig as { multiplier?: string; newMultiplier?: string; newMultiplierEffectiveTimestamp?: number } | undefined;
        const pz = ext.pausableConfig as { paused?: boolean } | undefined;
        const hook = ext.transferHook as { programId?: string | null } | undefined;
        s.mints[part[k]] = {
          decimals: info.decimals,
          multiplier: sc ? Number(sc.multiplier) : 1,
          next: sc ? Number(sc.newMultiplier) : 1,
          nextAt: sc ? Number(sc.newMultiplierEffectiveTimestamp ?? 0) : 0,
          flags: { mintAuthority: !!info.mintAuthority, freezeAuthority: !!info.freezeAuthority, pausable: !!pz, paused: pz?.paused === true, transferHook: !!hook?.programId, token2022: v!.owner === "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" },
          raw: JSON.stringify({ owner: v!.owner, decimals: info.decimals, mintAuthority: info.mintAuthority, freezeAuthority: info.freezeAuthority, scaledUiAmountConfig: sc ?? null, pausableConfig: pz ?? null }),
          at: Date.now(),
        };
      });
    } catch (e) { logUpstream("mints", e); }
  }
  s.mintsAt = Date.now();
}

type GtToken = { attributes: { address: string; price_usd: string | null }; relationships?: { top_pools?: { data?: { id: string }[] } } };
type GtPool = { id: string; attributes: { name: string; address: string; reserve_in_usd: string | null; volume_usd?: { h24?: string } }; relationships?: { dex?: { data?: { id: string } } } };

async function jobOnchain(s: State) {
  const mints = covered(s).map((c) => c.mint);
  try {
    const u = (await onchain(`/simple/networks/solana/token_price/${USDC}`)) as { data?: { attributes?: { token_prices?: Record<string, string> } } };
    const p = num(u.data?.attributes?.token_prices?.[USDC]);
    if (p) s.usdcUsd = p;
  } catch (e) { logUpstream("usdc", e); }
  let failed = false;
  for (let i = 0; i < mints.length; i += 30) {
    const part = mints.slice(i, i + 30);
    try {
      const d = (await onchain(`/networks/solana/tokens/multi/${part.join(",")}?include=top_pools`)) as { data?: GtToken[]; included?: GtPool[] };
      const pools = new Map((d.included ?? []).map((p) => [p.id, p]));
      for (const t of d.data ?? []) {
        const price = num(t.attributes.price_usd);
        if (!price) continue;
        const top = t.relationships?.top_pools?.data?.[0]?.id;
        const p = top ? pools.get(top) : undefined;
        const pool: PoolInfo | null = p ? { name: p.attributes.name, address: p.attributes.address, dex: p.relationships?.dex?.data?.id ?? "", reserveUsd: num(p.attributes.reserve_in_usd), volume24h: num(p.attributes.volume_usd?.h24) } : null;
        s.onchain[t.attributes.address] = { priceUsd: price, pool, at: Date.now(), raw: JSON.stringify({ address: t.attributes.address, price_usd: t.attributes.price_usd, top_pool: pool }) };
      }
    } catch (e) { failed = true; logUpstream("onchain", e); }
  }
  // A throttled pass is retried as soon as the lane reopens instead of waiting a full cycle.
  s.onchainAt = failed ? Date.now() - 50_000 : Date.now();
}

function fairOf(s: State, c: CatalogItem) {
  const v = s.venues[c.rwaId];
  const m = s.mints[c.mint];
  if (!v?.length || !m) return null;
  const agg = aggregateReference(v.map((x) => ({ ...x })));
  if (agg.ref == null) return null;
  const { multiplier } = effectiveMultiplier(m.multiplier, m.next, m.nextAt);
  return agg.ref * multiplier;
}

async function quoteLegs(c: CatalogItem, fair: number, dec: number, priceUsdc: number, sizeUsd: number): Promise<{ buy: ExecLeg | null; sell: ExecLeg | null }> {
  let buy: ExecLeg | null = null, sell: ExecLeg | null = null;
  try {
    const q = await jupQuote(USDC, c.mint, String(Math.round(sizeUsd * 1e6)));
    const x = execFromQuote("buy", q.inAmount, q.outAmount, dec, fair);
    if (x) buy = { sizeUsd, ...x, impactPct: num(q.priceImpactPct), at: Date.now(), route: routeLabel(q) };
  } catch (e) { logUpstream(`quote buy ${c.symbol}`, e); }
  try {
    const raw = BigInt(Math.round((sizeUsd / priceUsdc) * 10 ** Math.min(dec, 9))) * BigInt(10 ** Math.max(0, dec - 9));
    const q = await jupQuote(c.mint, USDC, raw.toString());
    const x = execFromQuote("sell", q.inAmount, q.outAmount, dec, fair);
    if (x) sell = { sizeUsd, ...x, impactPct: num(q.priceImpactPct), at: Date.now(), route: routeLabel(q) };
  } catch (e) { logUpstream(`quote sell ${c.symbol}`, e); }
  return { buy, sell };
}

async function jobQuotes(s: State) {
  // refresh the stalest liquid token, one at a time, so the free route API is never hammered
  const now = Date.now();
  const cands = covered(s)
    .map((c) => ({ c, oc: s.onchain[c.mint], m: s.mints[c.mint], q: s.quotes[c.mint] }))
    .filter((x) => x.oc && x.m && (x.oc.pool?.reserveUsd ?? 0) >= LIQUID_FOR_QUOTES)
    .sort((a, b) => (a.q?.at ?? 0) - (b.q?.at ?? 0));
  const next = cands[0];
  if (!next || (next.q && now - next.q.at < QUOTE_EVERY_MS)) return;
  const fair = fairOf(s, next.c);
  const usdc = s.usdcUsd;
  if (!fair || !usdc) return;
  const legs = await quoteLegs(next.c, fair, next.m.decimals, next.oc.priceUsd / usdc, BOARD_SIZE);
  s.quotes[next.c.mint] = { ...legs, at: Date.now() };
}

function jobRecord(s: State) {
  const now = Date.now();
  let n = 0;
  for (const r of buildRows(s)) {
    if (r.gap == null || r.gapNaive == null || r.ref == null || r.priceUsdc == null) continue;
    if ((r.pool?.reserveUsd ?? 0) < LIQUID_FOR_QUOTES) continue;
    const h = (s.history[r.mint] ??= []);
    h.push([now, +r.gap.toFixed(6), +r.gapNaive.toFixed(6), +r.ref.toFixed(4), +r.priceUsdc.toFixed(4)]);
    if (h.length > HISTORY_CAP) h.splice(0, h.length - HISTORY_CAP);
    n++;
  }
  if (n) {
    s.recorderSince ??= now;
    s.recordedAt = now;
    save(s);
  }
}

let alertsAt = 0;
/** Gap alerts: once a minute, judge every stored gap rule against the board and deliver what fired. */
async function jobAlerts() {
  alertsAt = Date.now();
  if (process.env.PLUMB_ALERTS_LOOP === "0") return;
  const { runAlertPass } = await import("@/lib/alerts/pass");
  await runAlertPass("gap");
}

const QUOTE_EVERY_MS = 3 * 60_000;
const QUOTE_FRESH_MS = 10 * 60_000;

// ---------- scheduler ----------

const JOBS: { name: string; every: number; needs: (s: State) => boolean; at: (s: State) => number; run: (s: State) => Promise<void> | void }[] = [
  { name: "catalog", every: 6 * 3600_000, needs: () => true, at: (s) => s.catalogAt, run: jobCatalog },
  { name: "venues", every: 3 * 60_000, needs: () => true, at: (s) => s.venuesAt, run: jobVenues },
  { name: "mints", every: 10 * 60_000, needs: (s) => s.catalog.length > 0 && s.venuesAt > 0, at: (s) => (covered(s).every((c) => s.mints[c.mint]) ? s.mintsAt : 0), run: jobMints },
  { name: "onchain", every: 2 * 60_000, needs: (s) => s.catalog.length > 0 && s.venuesAt > 0, at: (s) => s.onchainAt, run: jobOnchain },
  { name: "quotes", every: 0, needs: (s) => s.onchainAt > 0 && s.mintsAt > 0, at: () => 0, run: jobQuotes },
  { name: "alerts", every: 60_000, needs: (s) => s.onchainAt > 0 && s.venuesAt > 0 && s.mintsAt > 0, at: () => alertsAt, run: jobAlerts },
  { name: "record", every: 5 * 60_000, needs: (s) => s.onchainAt > 0 && s.venuesAt > 0, at: (s) => s.recordedAt, run: jobRecord },
];

function tick() {
  const st = g();
  for (const j of JOBS) {
    if (st.busy[j.name] || !j.needs(st.s) || Date.now() - j.at(st.s) < j.every) continue;
    st.busy[j.name] = true;
    Promise.resolve()
      .then(() => j.run(st.s))
      .catch((e) => logUpstream(j.name, e))
      .finally(() => { st.busy[j.name] = false; });
  }
}

export function ensureStarted() {
  const st = g();
  if (st.started) return;
  st.started = true;
  tick();
  setInterval(tick, 4_000).unref?.();
}

// ---------- read model ----------

export function buildRows(s: State): PlumbRow[] {
  const nowSec = Date.now() / 1000;
  const sess = usSession();
  return covered(s).map((c) => {
    const venues = (s.venues[c.rwaId] ?? []).map((v) => ({ ...v }));
    const agg = aggregateReference(venues, nowSec);
    const m = s.mints[c.mint];
    const eff = m ? effectiveMultiplier(m.multiplier, m.next, m.nextAt, nowSec) : null;
    const oc = s.onchain[c.mint];
    const poolPriceUsdc = oc && s.usdcUsd ? oc.priceUsd / s.usdcUsd : null;
    const fair = agg.ref != null && eff ? agg.ref * eff.multiplier : null;
    const q = s.quotes[c.mint];
    const qFresh = q && Date.now() - q.at < QUOTE_FRESH_MS ? q : null;
    // the executable mid (geometric mean of a real buy and a real sell at board size) beats the last pool trade
    const spreadPct = qFresh?.buy && qFresh?.sell && qFresh.sell.avgPrice > 0 ? qFresh.buy.avgPrice / qFresh.sell.avgPrice - 1 : null;
    // a route mid only stands in for the price when the round trip is tight; otherwise the pool price stays and the spread lowers the grade
    const mid = spreadPct != null && spreadPct < 0.02 ? Math.sqrt(qFresh!.buy!.avgPrice * qFresh!.sell!.avgPrice) : null;
    const priceUsdc = mid ?? poolPriceUsdc;
    const priceSource: PlumbRow["priceSource"] = mid != null ? "route" : poolPriceUsdc != null ? "pool" : null;
    const gr = grade({
      usedVenues: venues.filter((v) => v.used).length,
      dispersionBps: agg.dispersionBps,
      session: sess.session,
      refAgeSec: s.venuesAt ? (Date.now() - s.venuesAt) / 1000 : null,
      priceAgeSec: oc ? (Date.now() - oc.at) / 1000 : null,
      reserveUsd: oc?.pool?.reserveUsd ?? null,
      pendingMultiplier: !!eff?.pending,
      spreadPct,
    });
    return {
      mint: c.mint, symbol: c.symbol, name: c.name, issuer: c.issuer, issuerId: c.issuerId, coinId: c.coinId, rwaId: c.rwaId, rwaName: c.rwaName, rwaSymbol: c.rwaSymbol, assetType: c.assetType, image: c.image,
      decimals: m?.decimals ?? null,
      ref: agg.ref, refLo: agg.lo, refHi: agg.hi, refDispersionBps: agg.dispersionBps, refAt: s.venuesAt || null, refNewest: agg.newest, venues,
      multiplier: eff?.multiplier ?? null, nextMultiplier: eff?.pending?.next ?? null, nextMultiplierAt: eff?.pending?.at ?? null, multAt: m?.at ?? null, flags: m?.flags ?? null,
      priceUsd: oc?.priceUsd ?? null, usdcUsd: s.usdcUsd, priceUsdc, priceSource, poolPriceUsdc, priceAt: mid != null ? Math.min(qFresh!.buy!.at, qFresh!.sell!.at) : oc?.at ?? null, pool: oc?.pool ?? null,
      fair, gapNaive: gapOf(priceUsdc, agg.ref), gap: gapOf(priceUsdc, fair),
      buy: qFresh?.buy ?? null, sell: qFresh?.sell ?? null,
      grade: fair != null && priceUsdc != null ? gr.grade : null, gradeWhy: gr.why,
    };
  });
}

export function getBoard(): BoardPayload {
  ensureStarted();
  const st = g();
  const s = st.s;
  const rows = buildRows(s).sort((a, b) => (b.pool?.reserveUsd ?? -1) - (a.pool?.reserveUsd ?? -1));
  const liquid = rows.filter((r) => r.gap != null && (r.pool?.reserveUsd ?? 0) >= LIQUID_FOR_QUOTES);
  return {
    at: Date.now(),
    session: usSession(),
    source: { coingecko: CG_MODE, onchain: ONCHAIN_MODE },
    boardSizeUsd: BOARD_SIZE,
    recorderSince: s.recorderSince,
    stats: {
      tokens: rows.length,
      withPrice: rows.filter((r) => r.priceUsdc != null).length,
      withRef: rows.filter((r) => r.ref != null).length,
      venues: new Set(Object.values(s.venues).flat().map((v) => v.exchangeId)).size,
      medianAbsGap: median(liquid.map((r) => Math.abs(r.gap!))),
      medianAbsNaive: median(liquid.map((r) => Math.abs(r.gapNaive!))),
    },
    rows,
    warming: !s.venuesAt || !s.onchainAt || !s.mintsAt,
  };
}

export function plumbState() { ensureStarted(); return g().s; }
export { quoteLegs, fairOf };
export type { CatalogItem, State };
