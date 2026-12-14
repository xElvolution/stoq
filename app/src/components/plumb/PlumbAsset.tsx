"use client";

import Link from "next/link";
import type { AssetPayload, PlumbRow } from "@/lib/plumb/types";
import { QFact, QError, QHero, QLoading, QPage, QRisks, QSection } from "@/components/studio/quiet/kit";
import { usePlumbAsset } from "./usePlumb";
import { Attribution, GradeChip, SessionBadge, TokenLogo } from "./parts";
import { LineChart } from "./LineChart";
import { SwapTicket } from "./SwapTicket";
import { PlumbNav } from "./PlumbNav";
import { GapAlertForm, GapRuleList } from "./GapAlerts";
import { ago, clock, compactUsd, gapPct, gapTone, mult, usd } from "./format";

const short = (a: string) => a.slice(0, 4) + "..." + a.slice(-4);
const day = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const hm = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function PlumbAsset({ symbol }: { symbol: string }) {
  const { data, error, loading } = usePlumbAsset(symbol);
  const r = data?.row;
  return (
    <QPage
      wide
      title={r ? r.symbol : decodeURIComponent(symbol)}
      info={
        <>
          <p>Fair value is the median reference price of the stock times the share multiplier stored on the Solana mint.</p>
          <p>Real gap is the Solana price against fair value. The size ladder prices real Jupiter routes at each size; nothing is executed.</p>
        </>
      }
    >
      <PlumbNav />
      {loading && !data && <QLoading label="Loading token" />}
      {!data && !loading && error && <QError label="Plumb" title="This token did not load" message={error} />}
      {data && r && <Body a={data} r={r} />}
    </QPage>
  );
}

function Body({ a, r }: { a: AssetPayload; r: PlumbRow }) {
  const scaled = r.multiplier != null && Math.abs(r.multiplier - 1) > 1e-6;
  return (
    <>
      <div className="-mt-2 flex items-center gap-3">
        <TokenLogo row={r} size={44} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-ink">{r.name}</div>
          <div className="truncate text-[12.5px] text-dim">
            {r.issuer} · tracks {r.rwaName} ({r.rwaSymbol.toUpperCase()}) ·{" "}
            <a href={"https://solscan.io/token/" + r.mint} target="_blank" rel="noreferrer" className="fig underline underline-offset-2">{short(r.mint)}</a>
          </div>
        </div>
        <Link href="/app/plumb" className="shrink-0 text-[13px] font-medium text-ink underline underline-offset-2">All tokens</Link>
      </div>

      <QHero
        dense
        label="Real gap to fair value"
        aside={<SessionBadge session={a.session} onDark />}
        figure={<span className="fig">{gapPct(r.gap)}</span>}
        sentence={
          r.fair != null
            ? "Fair value " + usd(r.fair) + " = reference " + usd(r.ref) + " x multiplier " + mult(r.multiplier) + "." + (scaled ? " Naive math reads " + gapPct(r.gapNaive) + "." : "")
            : "No fresh reference for this stock right now."
        }
      >
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <GradeChip grade={r.grade} word />
          {r.gradeWhy.slice(0, 3).map((w) => <span key={w} className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] text-white/75">{w}</span>)}
        </div>
      </QHero>

      <div className="grid gap-3 lg:grid-cols-3">
        <Group title="Reference">
          <QFact k="Median index" v={usd(r.ref)} sub={r.venues.filter((v) => v.used).length + " of " + r.venues.length + " venues used"} />
          <QFact k="Range" v={usd(r.refLo) + " to " + usd(r.refHi)} />
          <QFact k="Agreement" v={r.refDispersionBps != null ? r.refDispersionBps.toFixed(0) + " bps" : "-"} />
          <QFact k="Read" v={ago(r.refAt)} />
        </Group>
        <Group title="Token">
          <QFact k="Share multiplier" v={mult(r.multiplier)} sub="1 token = this many shares" />
          <QFact k="Next change" v={r.nextMultiplier != null ? mult(r.nextMultiplier) : "None scheduled"} sub={r.nextMultiplierAt ? hm(r.nextMultiplierAt * 1000) : undefined} />
          <QFact k="Fair value per token" v={usd(r.fair)} />
          <QFact k="Read from the mint" v={ago(r.multAt)} />
        </Group>
        <Group title="Solana price">
          <QFact k={r.priceSource === "route" ? "Route mid at $1,000" : "Last pool price"} v={usd(r.priceUsdc)} sub="In USDC" />
          <QFact k="Pool price" v={usd(r.poolPriceUsdc)} sub={r.pool ? r.pool.name + " on " + r.pool.dex : "No pool reported"} />
          <QFact k="Pool liquidity" v={compactUsd(r.pool?.reserveUsd)} sub={r.pool ? compactUsd(r.pool.volume24h) + " traded in 24h" : undefined} />
          <QFact k="Read" v={ago(r.priceAt)} />
        </Group>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Ladder a={a} />
        <Charts a={a} r={r} />
      </div>

      <SwapTicket row={r} />

      <QSection title="Gap alert" aside="Checked every minute">
        <div className="rounded-[24px] bg-surface px-4 py-4">
          <GapAlertForm rows={[r]} symbol={r.symbol} compact />
          <GapRuleList rows={[r]} symbol={r.symbol} />
        </div>
      </QSection>

      <Venues r={r} />
      <Elsewhere a={a} r={r} />
      <Receipts a={a} />

      <QRisks>
        <p>{r.symbol} is a claim issued by {r.issuer}, not a share of {r.rwaName}. Redemption, pauses and freezes follow the issuer terms.</p>
        <p>Perpetual index prices keep moving when the US market is closed. Outside the session the gap is graded lower.</p>
        {scaled && <p>This token represents {mult(r.multiplier)} shares. Comparing its price to one share without the multiplier overstates the premium.</p>}
        <p>Route quotes are prices, not fills. Slippage and pool moves between quote and trade can change the result.</p>
      </QRisks>
      <Attribution />
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[24px] bg-surface">
      <div className="px-4 pb-1 pt-3.5 text-[14px] font-semibold text-ink">{title}</div>
      {children}
    </div>
  );
}

function Ladder({ a }: { a: AssetPayload }) {
  return (
    <div className="rounded-[24px] bg-surface px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-[14px] font-semibold text-ink">Executable gap by size</div>
        <div className="text-[11.5px] text-faint">{a.ladderAt ? "Jupiter routes, " + ago(a.ladderAt) : "Jupiter routes"}</div>
      </div>
      {a.ladder.length ? (
        <table className="mt-2 w-full text-[13px]">
          <thead className="text-[11.5px] text-dim">
            <tr className="border-b border-line">
              <th className="py-2 text-left font-medium">Size</th>
              <th className="py-2 text-right font-medium">Buy price</th>
              <th className="py-2 text-right font-medium">Buy gap</th>
              <th className="py-2 text-right font-medium">Sell price</th>
              <th className="py-2 text-right font-medium">Sell gap</th>
            </tr>
          </thead>
          <tbody>
            {a.ladder.map((l) => (
              <tr key={l.sizeUsd} className="border-b border-line last:border-0">
                <td className="fig py-2.5 text-left font-semibold text-ink">{compactUsd(l.sizeUsd)}</td>
                <td className="fig py-2.5 text-right text-ink">{l.buy ? usd(l.buy.avgPrice) : <span className="text-faint">No route</span>}</td>
                <td className={"fig py-2.5 text-right font-medium " + gapTone(l.buy?.gap)}>{l.buy ? gapPct(l.buy.gap) : "-"}</td>
                <td className="fig py-2.5 text-right text-ink">{l.sell ? usd(l.sell.avgPrice) : <span className="text-faint">No route</span>}</td>
                <td className={"fig py-2.5 text-right font-medium " + gapTone(l.sell?.gap)}>{l.sell ? gapPct(l.sell.gap) : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="mt-3 space-y-2" aria-label="Pricing routes">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-9 animate-pulse rounded-xl bg-surface-3" />)}
          <div className="text-[12px] text-dim">Pricing four sizes on Jupiter. This takes about ten seconds.</div>
        </div>
      )}
      {a.ladder.length > 0 && (
        <div className="mt-2 text-[11.5px] text-faint">
          Routes: {[...new Set(a.ladder.flatMap((l) => [l.buy?.route, l.sell?.route]).filter(Boolean))].join(", ")}
        </div>
      )}
    </div>
  );
}

function Charts({ a, r }: { a: AssetPayload; r: PlumbRow }) {
  const m = r.multiplier ?? 1;
  const perShare = a.candles.map((c) => ({ t: c.t, v: c.c / m }));
  const gaps = a.history.map((h) => ({ t: h[0], v: h[1] * 100 }));
  const naive = a.history.map((h) => ({ t: h[0], v: h[2] * 100 }));
  const showNaive = r.multiplier != null && Math.abs(r.multiplier - 1) > 1e-6;
  return (
    <div className="flex flex-col rounded-[24px] bg-surface px-4 py-3.5">
      {gaps.length >= 3 ? (
        <>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-[14px] font-semibold text-ink">Recorded gap</div>
            <div className="text-[11.5px] text-faint">Every 5 minutes since {day(a.history[0][0])}</div>
          </div>
          <div className="mt-2">
            <LineChart
              lines={[
                { points: gaps, className: "stroke-ink", label: "Real gap" },
                ...(showNaive ? [{ points: naive, className: "stroke-faint", dashed: true, label: "Naive gap" }] : []),
              ]}
              fmtY={(v) => (v > 0 ? "+" : "") + v.toFixed(2) + "%"}
              fmtX={hm}
            />
          </div>
        </>
      ) : perShare.length >= 2 ? (
        <>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-[14px] font-semibold text-ink">Pool price per share, 7 days</div>
            <div className="text-[11.5px] text-faint">Hourly closes / {mult(m)}</div>
          </div>
          <div className="mt-2">
            <LineChart
              lines={[
                { points: perShare, className: "stroke-ink", label: "Solana pool, per share" },
                ...(r.ref != null ? [{ points: [{ t: perShare[0].t, v: r.ref }, { t: perShare[perShare.length - 1].t, v: r.ref }], className: "stroke-up", dashed: true, label: "Reference now " + usd(r.ref) }] : []),
              ]}
              fmtY={(v) => usd(v)}
              fmtX={day}
            />
          </div>
          <div className="mt-2 text-[11.5px] text-faint">The recorded gap line replaces this chart once Plumb has 15 minutes of its own readings for {r.symbol}.</div>
        </>
      ) : (
        <>
          <div className="text-[14px] font-semibold text-ink">History</div>
          <div className="mt-1 text-[13px] text-dim">No pool candles for this token yet. Plumb records the gap every 5 minutes for tokens with a pool over $10k.</div>
        </>
      )}
    </div>
  );
}

function Venues({ r }: { r: PlumbRow }) {
  return (
    <QSection title="Reference venues" aside={"Read " + clock(r.refAt)}>
      <div className="overflow-hidden rounded-[24px] bg-surface">
        <div className="no-scrollbar overflow-x-auto">
          <table className="w-full min-w-[620px] text-[13px]">
            <thead className="text-[11.5px] text-dim">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 text-left font-medium">Venue</th>
                <th className="px-3 py-2.5 text-right font-medium">Index</th>
                <th className="px-3 py-2.5 text-right font-medium">Last</th>
                <th className="px-3 py-2.5 text-right font-medium">Funding</th>
                <th className="px-3 py-2.5 text-right font-medium">Open interest</th>
                <th className="px-3 py-2.5 text-right font-medium">Updated</th>
                <th className="px-4 py-2.5 text-right font-medium">Used</th>
              </tr>
            </thead>
            <tbody>
              {r.venues.map((v) => (
                <tr key={v.exchangeId + v.symbol} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5"><span className="font-semibold text-ink">{v.exchange}</span> <span className="text-[11.5px] text-dim">{v.symbol}</span></td>
                  <td className="fig px-3 py-2.5 text-right text-ink">{usd(v.index)}</td>
                  <td className="fig px-3 py-2.5 text-right text-ink">{usd(v.last)}</td>
                  <td className="fig px-3 py-2.5 text-right text-dim">{v.funding != null ? v.funding.toFixed(4) + "%" : "-"}</td>
                  <td className="fig px-3 py-2.5 text-right text-dim">{compactUsd(v.oiUsd)}</td>
                  <td className="fig px-3 py-2.5 text-right text-dim">{v.lastTraded ? ago(v.lastTraded * 1000) : "-"}</td>
                  <td className="px-4 py-2.5 text-right">{v.used ? <span className="text-[12px] font-medium text-up">Used</span> : <span className="text-[12px] text-warn">{v.note ?? "Set aside"}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </QSection>
  );
}

function Elsewhere({ a, r }: { a: AssetPayload; r: PlumbRow }) {
  if (!a.siblings.length && !a.otherChains.length) return null;
  return (
    <QSection title={"Same stock elsewhere"} aside={r.rwaName}>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        <div className="overflow-hidden rounded-[24px] bg-surface">
          <div className="px-4 pb-1 pt-3.5 text-[14px] font-semibold text-ink">On Solana</div>
          {[{ mint: r.mint, symbol: r.symbol, issuer: r.issuer, priceUsdc: r.priceUsdc, gap: r.gap, reserveUsd: r.pool?.reserveUsd ?? null, self: true }, ...a.siblings.map((s) => ({ ...s, self: false }))].map((s) => (
            <Link key={s.mint} href={"/app/plumb/" + encodeURIComponent(s.symbol)} className={"flex min-h-[52px] items-center gap-3 border-b border-line px-4 py-2 last:border-0 " + (s.self ? "bg-surface-2" : "")}>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-semibold text-ink">{s.symbol}{s.self && <span className="ml-1.5 text-[11.5px] font-normal text-dim">this token</span>}</div>
                <div className="truncate text-[11.5px] text-dim">{s.issuer} · {s.reserveUsd != null ? compactUsd(s.reserveUsd) + " pool" : "No pool reported"}</div>
              </div>
              <div className="text-right">
                <div className={"fig text-[14px] font-semibold " + gapTone(s.gap)}>{gapPct(s.gap)}</div>
                <div className="fig text-[11.5px] text-faint">{usd(s.priceUsdc)}</div>
              </div>
            </Link>
          ))}
        </div>
        <div className="overflow-hidden rounded-[24px] bg-surface">
          <div className="px-4 pb-1 pt-3.5 text-[14px] font-semibold text-ink">Issued on other chains</div>
          {a.otherChains.slice(0, 6).map((c) => (
            <div key={c.issuer + c.symbol} className="border-b border-line px-4 py-2.5 last:border-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[14px] font-semibold text-ink">{c.symbol}</span>
                <span className="shrink-0 text-[11.5px] text-dim">{c.issuer}</span>
              </div>
              <div className="mt-0.5 text-[12px] leading-snug text-dim">{c.chains.join(", ")}</div>
            </div>
          ))}
        </div>
      </div>
    </QSection>
  );
}

function Receipts({ a }: { a: AssetPayload }) {
  return (
    <QSection title="Receipts" aside="Every number, and the call it came from">
      <div className="overflow-hidden rounded-[24px] bg-surface">
        {a.receipts.map((x) => (
          <div key={x.what} className="border-b border-line px-4 py-3 last:border-0 lg:grid lg:grid-cols-[200px_1fr_110px] lg:gap-4">
            <div>
              <div className="text-[13.5px] font-semibold text-ink">{x.what}</div>
              <div className="text-[11.5px] text-dim">{x.source}</div>
            </div>
            <div className="mt-1 min-w-0 lg:mt-0">
              <div className="fig whitespace-pre-line break-all text-[11.5px] leading-relaxed text-dim">{x.endpoint}</div>
              <div className="fig mt-1 break-words text-[12px] text-ink">{x.sample}</div>
            </div>
            <div className="fig mt-1 text-[11.5px] text-faint lg:mt-0 lg:text-right">{x.at ? clock(x.at) : "cached"}</div>
          </div>
        ))}
      </div>
    </QSection>
  );
}
