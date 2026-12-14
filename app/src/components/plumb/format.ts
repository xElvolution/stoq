import type { Grade } from "@/lib/plumb/types";

export function gapPct(g: number | null | undefined, d = 2) {
  if (g == null || !Number.isFinite(g)) return "-";
  const v = g * 100;
  if (Math.abs(v) >= 100) return (v > 0 ? "+" : "-") + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 }) + "%";
  return (v > 0 ? "+" : v < 0 ? "-" : "") + Math.abs(v).toFixed(d) + "%";
}
/** A token above fair value is a premium (red for a buyer), under fair value a discount (green). Inside 0.25% stays neutral. */
export function gapTone(g: number | null | undefined) {
  if (g == null || Math.abs(g) < 0.0025) return "text-dim";
  return g < 0 ? "text-up" : "text-down";
}
export function usd(n: number | null | undefined, d = 2) {
  if (n == null || !Number.isFinite(n)) return "-";
  const a = Math.abs(n);
  const digits = a >= 10_000 ? 0 : a === 0 ? 2 : a < 1 ? 4 : d;
  return (n < 0 ? "-" : "") + "$" + a.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export function compactUsd(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "-";
  const a = Math.abs(n);
  if (a >= 1e9) return "$" + (n / 1e9).toFixed(1) + "B";
  if (a >= 1e6) return "$" + (n / 1e6).toFixed(a >= 1e7 ? 1 : 2) + "M";
  if (a >= 1e3) return "$" + (n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + "k";
  return "$" + n.toFixed(0);
}
export function mult(m: number | null | undefined) {
  if (m == null || !Number.isFinite(m)) return "-";
  if (Math.abs(m - Math.round(m)) < 1e-9) return m.toFixed(0) + "x";
  return m.toFixed(m >= 10 ? 3 : 5) + "x";
}
export function ago(t: number | null | undefined, now = Date.now()) {
  if (!t) return "-";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return s + "s ago";
  if (s < 3600) return Math.round(s / 60) + "m ago";
  if (s < 86_400) return Math.round(s / 3600) + "h ago";
  return Math.round(s / 86_400) + "d ago";
}
export function clock(t: number | null | undefined) {
  if (!t) return "-";
  return new Date(t).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}
export const GRADE_TONE: Record<Grade, string> = {
  A: "bg-up/15 text-up",
  B: "bg-surface-3 text-ink",
  C: "bg-warn/15 text-warn",
  D: "bg-down/15 text-down",
};
export const GRADE_WORD: Record<Grade, string> = { A: "Tight", B: "Good", C: "Loose", D: "Unreliable" };
