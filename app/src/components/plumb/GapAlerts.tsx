"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { PlumbRow } from "@/lib/plumb/types";
import { useAlertRules, newId } from "@/components/alerts/useAlerts";
import { gapRuleText, type GapRule } from "@/lib/alerts/types";
import { gapPct, gapTone } from "./format";

const PCTS = [0.25, 0.5, 1, 2];
type Dir = GapRule["dir"];

/** Same test the server applies before it judges a gap. */
const alertable = (r: PlumbRow) => r.gap != null && r.priceSource === "route" && !!r.grade && r.grade !== "D";
const DIRS: { id: Dir; label: string }[] = [
  { id: "discount", label: "Below fair" },
  { id: "premium", label: "Above fair" },
  { id: "either", label: "Either way" },
];

export function useGapRules() {
  const { rules, add, remove } = useAlertRules();
  const gaps = useMemo(() => rules.filter((r): r is GapRule => r.kind === "gap"), [rules]);
  return { gaps, add, remove };
}

/** Pick a token (or use the one given), a direction and a threshold. Rules are saved on this device and mirrored to the server, which watches them every minute. */
export function GapAlertForm({ rows, symbol, compact = false }: { rows: PlumbRow[]; symbol?: string; compact?: boolean }) {
  const { gaps, add } = useGapRules();
  const options = useMemo(() => rows.filter((r) => alertable(r)).sort((a, b) => (b.pool?.reserveUsd ?? 0) - (a.pool?.reserveUsd ?? 0)), [rows]);
  const [pick, setPick] = useState(symbol ?? "");
  const sym = symbol ?? (pick || options[0]?.symbol || "");
  const row = rows.find((r) => r.symbol === sym) ?? null;
  const [dir, setDir] = useState<Dir>("discount");
  const [pct, setPct] = useState("0.5");
  const [saved, setSaved] = useState<string | null>(null);
  const n = Number(pct);
  const valid = Number.isFinite(n) && n >= 0.05 && n <= 50;
  const dup = gaps.some((g) => g.symbol === sym && g.dir === dir && g.pct === Math.round(n * 100) / 100);
  const ungraded = row != null && !alertable(row);
  const already = row?.gap != null && valid && (dir === "discount" ? row.gap <= -n / 100 : dir === "premium" ? row.gap >= n / 100 : Math.abs(row.gap) >= n / 100);
  const problem = !sym ? "Pick a token" : !valid ? "Enter 0.05 to 50" : dup ? "You already have this alert" : null;

  const create = () => {
    if (problem) return;
    const r: GapRule = { id: newId(), kind: "gap", symbol: sym, dir, pct: Math.round(n * 100) / 100 };
    add(r);
    setSaved(gapRuleText(r));
  };

  return (
    <div className={compact ? "" : "rounded-[24px] bg-surface px-4 py-4"}>
      <div className={"grid gap-3 " + (symbol ? "lg:grid-cols-[1fr_1fr_auto] lg:items-end" : "")}>
        {!symbol && (
          <div>
            <label htmlFor="gap-token" className="text-[12.5px] text-dim">Token</label>
            <select id="gap-token" value={sym} onChange={(e) => { setPick(e.target.value); setSaved(null); }} className="mt-1.5 h-11 w-full rounded-full bg-surface-2 px-4 text-[14px] text-ink outline-none">
              {options.map((r) => <option key={r.mint} value={r.symbol}>{r.symbol} · {gapPct(r.gap)}</option>)}
            </select>
          </div>
        )}
        <div>
          <div className="text-[12.5px] text-dim">Alert me when it is</div>
          <div className="mt-1.5 flex gap-1.5" role="group" aria-label="Direction">
            {DIRS.map((d) => (
              <button key={d.id} type="button" aria-pressed={dir === d.id} onClick={() => { setDir(d.id); setSaved(null); }} className={"h-11 flex-1 rounded-full px-3 text-[13.5px] font-medium " + (dir === d.id ? "bg-ink text-bg" : "bg-surface-3 text-dim")}>{d.label}</button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="gap-pct" className="text-[12.5px] text-dim">By at least</label>
          <div className="mt-1.5 flex items-center gap-1.5">
            <div className="flex h-11 w-[88px] shrink-0 items-center rounded-full bg-surface-2 px-3.5">
              <input id="gap-pct" inputMode="decimal" value={pct} onChange={(e) => { setPct(e.target.value.replace(/[^0-9.]/g, "")); setSaved(null); }} className="fig w-full min-w-0 bg-transparent text-[15px] font-medium text-ink outline-none" />
              <span className="text-dim">%</span>
            </div>
            {PCTS.map((p) => (
              <button key={p} type="button" aria-pressed={n === p} onClick={() => { setPct(String(p)); setSaved(null); }} className={"fig h-11 min-w-0 flex-1 rounded-full text-[13.5px] font-medium " + (n === p ? "bg-ink text-bg" : "bg-surface-3 text-dim")}>{p}%</button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-[12.5px] leading-snug text-dim" aria-live="polite">
          {saved ? <span className="text-ink">Saved: {saved}. Plumb checks every minute.</span>
            : ungraded ? "This token has no tradable, trustworthy gap right now (no live Jupiter route, or grade D), so an alert would wait until it does."
            : row?.gap != null ? <>Now <span className={"fig font-medium " + gapTone(row.gap)}>{gapPct(row.gap)}</span> from fair value{already ? ". It is already past that line, so you will be alerted in the next minute." : "."}</> : "Plumb checks every minute."}
        </div>
        <button type="button" onClick={create} disabled={!!problem} className="h-11 shrink-0 rounded-full bg-ink px-6 text-[14.5px] font-semibold text-bg disabled:opacity-40">{problem ?? "Add alert"}</button>
      </div>
    </div>
  );
}

/** The gap alerts on this device, each with the token's gap right now. Pass a symbol to show only that token's. */
export function GapRuleList({ rows, symbol }: { rows: PlumbRow[]; symbol?: string }) {
  const { gaps, remove } = useGapRules();
  const mine = symbol ? gaps.filter((g) => g.symbol === symbol) : gaps;
  if (!mine.length) return null;
  return (
    <ul className={"divide-y divide-line" + (symbol ? " mt-3 border-t border-line" : "")}>
      {mine.map((g) => {
        const r = rows.find((x) => x.symbol === g.symbol);
        return (
          <li key={g.id} className="flex min-h-[56px] items-center gap-3 py-2">
            <div className="min-w-0 flex-1">
              <Link href={"/app/plumb/" + encodeURIComponent(g.symbol)} className="block truncate text-[14px] font-semibold text-ink">{gapRuleText(g)}</Link>
              <div className="text-[12px] text-dim">Now <span className={"fig " + gapTone(r?.gap)}>{r?.gap != null ? gapPct(r.gap) : "no reading"}</span>{r?.grade ? " · grade " + r.grade : ""}</div>
            </div>
            <button type="button" onClick={() => remove(g.id)} aria-label={"Remove " + gapRuleText(g)} className="h-11 min-w-[64px] rounded-full px-3 text-[13px] font-medium text-dim hover:text-down">Remove</button>
          </li>
        );
      })}
    </ul>
  );
}
