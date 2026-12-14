import type { Grade, Venue } from "./types";

export const median = (xs: number[]): number | null => {
  const v = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

/** Multiplier in force now: the scheduled one once its timestamp has passed. */
export function effectiveMultiplier(cur: number, next: number, effectiveAt: number, nowSec = Date.now() / 1000) {
  const active = effectiveAt > 0 && nowSec >= effectiveAt ? next : cur;
  const pending = effectiveAt > nowSec && next !== cur ? { next, at: effectiveAt } : null;
  return { multiplier: active, pending };
}

export const OUTLIER = 0.015; // a venue more than 1.5% from the median of its peers is shown but not used
export const FRESH_SEC = 20 * 60; // a venue that has not traded for 20 minutes is shown but not used

/** Median of fresh venue index prices, with outliers set aside. */
export function aggregateReference(venues: Venue[], nowSec = Date.now() / 1000) {
  for (const v of venues) {
    v.used = false;
    v.note = nowSec - v.lastTraded > FRESH_SEC ? "No trade in the last 20 minutes" : null;
  }
  const fresh = venues.filter((v) => !v.note && v.index > 0);
  const m0 = median(fresh.map((v) => v.index));
  if (m0 == null) return { ref: null, lo: null, hi: null, dispersionBps: null, newest: null };
  for (const v of fresh) {
    if (Math.abs(v.index / m0 - 1) > OUTLIER) v.note = "Set aside: more than 1.5% from the other venues";
    else v.used = true;
  }
  const used = venues.filter((v) => v.used);
  const ref = median(used.map((v) => v.index));
  if (ref == null) return { ref: null, lo: null, hi: null, dispersionBps: null, newest: null };
  const lo = Math.min(...used.map((v) => v.index));
  const hi = Math.max(...used.map((v) => v.index));
  return { ref, lo, hi, dispersionBps: ((hi - lo) / ref) * 10_000, newest: Math.max(...used.map((v) => v.lastTraded)) };
}

export const gapOf = (price: number | null, fair: number | null) => (price != null && fair != null && fair > 0 ? price / fair - 1 : null);

export function grade(opts: { usedVenues: number; dispersionBps: number | null; session: string; refAgeSec: number | null; priceAgeSec: number | null; reserveUsd: number | null; pendingMultiplier: boolean; spreadPct?: number | null }): { grade: Grade | null; why: string[] } {
  const why: string[] = [];
  const { usedVenues: n, dispersionBps: d } = opts;
  if (!n || d == null) return { grade: null, why: ["No fresh reference venue"] };
  let g = n >= 3 && d <= 20 ? 0 : n >= 2 && d <= 50 ? 1 : n >= 1 && d <= 120 ? 2 : 3;
  if (n === 1) why.push("Only one venue prices this stock right now");
  else why.push(`${n} venues agree within ${d.toFixed(0)} bps`);
  if (opts.session !== "open") {
    g = Math.min(3, g + 1);
    why.push("US cash market is not open, the reference is a 24/7 perp index");
  }
  if (opts.refAgeSec != null && opts.refAgeSec > 15 * 60) { g = 3; why.push("Reference is more than 15 minutes old"); }
  if (opts.priceAgeSec != null && opts.priceAgeSec > 15 * 60) { g = 3; why.push("Onchain price is more than 15 minutes old"); }
  if (opts.reserveUsd != null && opts.reserveUsd < 25_000) { g = Math.min(3, g + 1); why.push("Thin Solana pool, under $25k of liquidity"); }
  if (opts.reserveUsd == null) { g = Math.min(3, g + 1); why.push("No pool liquidity reported for this token"); }
  if (opts.spreadPct != null && opts.spreadPct > 0.03) { g = 3; why.push("A $1,000 round trip costs " + (opts.spreadPct * 100).toFixed(1) + "%"); }
  else if (opts.spreadPct != null && opts.spreadPct > 0.01) { g = Math.min(3, g + 1); why.push("A $1,000 round trip costs " + (opts.spreadPct * 100).toFixed(1) + "%"); }
  if (opts.pendingMultiplier) { g = Math.min(3, g + 1); why.push("A multiplier change is scheduled"); }
  return { grade: (["A", "B", "C", "D"] as Grade[])[g], why };
}

/** Average execution price per whole token and the gap to fair value for one Jupiter quote. */
export function execFromQuote(side: "buy" | "sell", inAmount: string, outAmount: string, tokenDecimals: number, fair: number) {
  const usdc = (side === "buy" ? Number(inAmount) : Number(outAmount)) / 1e6;
  const tok = (side === "buy" ? Number(outAmount) : Number(inAmount)) / 10 ** tokenDecimals;
  if (!(usdc > 0) || !(tok > 0)) return null;
  const avg = usdc / tok;
  return { avgPrice: avg, gap: avg / fair - 1 };
}
