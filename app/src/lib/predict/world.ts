import "server-only";

/** Live prediction markets from other categories (Polymarket's public Gamma API), shown next to Stoq's own stock markets on Predict.
 *  These are display-only on Stoq: the Yes / No buttons open the market on Polymarket. */

export type WorldCat = "stocks" | "crypto" | "politics" | "sports" | "macro" | "tech";

export interface WorldMarket {
  id: string;
  category: WorldCat;
  label: string;
  question: string;
  image: string | null;
  price: number;
  yesLabel: string;
  noLabel: string;
  volume: number;
  liquidity: number;
  endTs: number;
  startTs: number;
  url: string;
}

const TAGS: Record<WorldCat, string> = { stocks: "stocks", crypto: "crypto", politics: "politics", sports: "sports", macro: "economy", tech: "tech" };
const LABELS: Record<WorldCat, string> = { stocks: "Stocks", crypto: "Crypto", politics: "Politics", sports: "Sports", macro: "Macro", tech: "Tech / AI" };
const PER_CAT = 9;

type Raw = Record<string, unknown>;
const arr = (v: unknown): string[] => { try { const a = typeof v === "string" ? JSON.parse(v) : v; return Array.isArray(a) ? a.map(String) : []; } catch { return []; } };
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const ts = (v: unknown) => { const t = typeof v === "string" ? Date.parse(v) : NaN; return Number.isFinite(t) ? Math.floor(t / 1000) : 0; };

function pick(e: Raw, cat: WorldCat): WorldMarket | null {
  const now = Date.now() / 1000;
  const ms = (Array.isArray(e.markets) ? (e.markets as Raw[]) : []).filter((m) => m.closed !== true && m.active !== false && arr(m.outcomePrices).length === 2);
  if (!ms.length) return null;
  const end = (m: Raw) => ts(m.endDate) || ts(e.endDate);
  const pool = ms.filter((m) => !end(m) || end(m) > now);
  if (!pool.length) return null;
  // Prefer the headline market, otherwise the most contested open outcome (closest to 50%).
  const title = String(e.title ?? "");
  const head = pool.find((m) => String(m.question ?? "") === title);
  const p0 = (m: Raw) => num(arr(m.outcomePrices)[0]);
  const m = head ?? [...pool].sort((a, b) => Math.abs(p0(a) - 0.5) - Math.abs(p0(b) - 0.5))[0];
  const outs = arr(m.outcomes);
  const q = String(m.question ?? title);
  const image = (typeof m.image === "string" && m.image) || (typeof e.image === "string" && e.image) || (typeof e.icon === "string" && e.icon) || null;
  return {
    id: "pm-" + String(m.id ?? e.id),
    category: cat,
    label: LABELS[cat],
    question: q || title,
    image,
    price: Math.max(0, Math.min(1, p0(m))),
    yesLabel: outs[0] || "Yes",
    noLabel: outs[1] || "No",
    volume: num(e.volume) || num(m.volume),
    liquidity: num(e.liquidity) || num(m.liquidity),
    endTs: end(m),
    startTs: ts(m.startDate) || ts(e.startDate),
    url: "https://polymarket.com/event/" + String(e.slug ?? m.slug ?? ""),
  };
}

async function forCat(cat: WorldCat): Promise<WorldMarket[]> {
  const u = "https://gamma-api.polymarket.com/events?limit=30&active=true&closed=false&tag_slug=" + TAGS[cat] + "&order=volume24hr&ascending=false";
  const r = await fetch(u, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
  if (!r.ok) throw new Error("gamma " + cat + " HTTP " + r.status);
  const events = (await r.json()) as Raw[];
  const out: WorldMarket[] = [];
  for (const e of events) {
    const w = pick(e, cat);
    if (w) out.push(w);
    if (out.length >= PER_CAT) break;
  }
  return out;
}

let cache: { at: number; v: WorldMarket[] } | null = null;
let inflight: Promise<WorldMarket[]> | null = null;

export async function worldMarkets(maxAgeMs = 60_000): Promise<WorldMarket[]> {
  if (cache && Date.now() - cache.at < maxAgeMs) return cache.v;
  if (inflight) return inflight;
  inflight = (async () => {
    const cats = Object.keys(TAGS) as WorldCat[];
    const res = await Promise.allSettled(cats.map(forCat));
    const seen = new Set<string>();
    const all: WorldMarket[] = [];
    for (const r of res) if (r.status === "fulfilled") for (const w of r.value) { if (!seen.has(w.id)) { seen.add(w.id); all.push(w); } }
    // If every upstream call failed, keep serving the last good list instead of breaking the page.
    if (!all.length && cache) return cache.v;
    if (all.length) cache = { at: Date.now(), v: all };
    return all;
  })().finally(() => { inflight = null; });
  return inflight;
}
