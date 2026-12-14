import "server-only";
import { buildRows, plumbState } from "./engine";
import type { Facts } from "@/lib/alerts/evaluate";

const FRESH_MS = 10 * 60_000;

/** The gaps alerts are judged on. A token is left out when its grade is D, it has no live Jupiter route (a pool-only price is not one you can trade at), its price is older than ten minutes, or it has no fair value, so a bad read never fires an alert. */
export function gapFacts(): NonNullable<Facts["gaps"]> {
  const now = Date.now();
  const out: NonNullable<Facts["gaps"]> = {};
  for (const r of buildRows(plumbState())) {
    if (r.gap == null || r.fair == null || r.priceUsdc == null || r.priceSource !== "route" || !r.grade || r.grade === "D") continue;
    if (!r.priceAt || now - r.priceAt > FRESH_MS) continue;
    out[r.symbol] = { gap: r.gap, naive: r.gapNaive, grade: r.grade, priceUsdc: r.priceUsdc, fair: r.fair };
  }
  return out;
}
