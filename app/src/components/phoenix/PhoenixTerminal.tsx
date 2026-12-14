"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useWallet } from "@/lib/wallet";
import { Info } from "@/components/v3/ui";
import { Tabs, useNow } from "@/components/ui/kit";
import { CandleChart, withMas } from "@/components/perps/CandleChart";
import { BottomSheet, Logo, TxSheet, fmtCompact, fmtPx, fmtUsd, signed, timeAgo, type Receipt, type TxView } from "@/components/perps/parts";
import { short } from "@/lib/format";
import { PHOENIX_APP, solscanTx, type PhxAccount, type PhxBook, type PhxClass, type PhxFill, type PhxMarket } from "@/lib/phoenix/types";
import { PHX_GENERIC, phxErrorText, usePhxAccount, usePhxCandles, usePhxMarket, usePhxMarkets, usePhxSend } from "./usePhoenix";

const TFS = ["15m", "1h", "4h", "1D"] as const;
type Tf = (typeof TFS)[number];
type Run = (label: string, fn: () => Promise<{ sig: string; receipt: Omit<Receipt, "sig"> }>) => Promise<boolean>;

const CLASS_LABEL: Record<PhxClass, string> = { stocks: "Stock", crypto: "Crypto", commodities: "Commodity", fx: "FX" };
const decimalsOf = (lot: number) => Math.max(0, Math.round(-Math.log10(lot)));
/** compact base units with no currency sign: 1.2K, 3.4M */
const compactUnits = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : n.toLocaleString("en-US", { maximumFractionDigits: n >= 100 ? 0 : 2 }));
const fmtUnits = (n: number, lot: number) => n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: decimalsOf(lot) });
const pct = (f: number | null | undefined, d = 2) => (f == null || !Number.isFinite(f) ? "-" : `${f >= 0 ? "+" : "-"}${Math.abs(f * 100).toFixed(d)}%`);
const tone = (f: number | null | undefined) => (f == null ? "ap-v" : f >= 0 ? "ap-up" : "ap-dn");

/** Phoenix's own market logo, falling back to Stoq's token logos */
export function PhxLogo({ m, size = 32 }: { m: Pick<PhxMarket, "symbol" | "logo">; size?: number }) {
  const [ok, setOk] = useState(true);
  useEffect(() => setOk(true), [m.logo]);
  if (!m.logo || !ok) return <Logo symbol={m.symbol} size={size} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={m.logo} alt="" width={size} height={size} onError={() => setOk(false)} className="shrink-0 rounded-full border border-line-2 bg-surface-2 object-cover" style={{ width: size, height: size }} />;
}

/** the Phoenix mark, shown wherever the venue needs naming */
export function PhoenixTag({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex h-[22px] shrink-0 items-center gap-1 rounded-md border border-line-2 px-1.5 text-[11px] font-medium text-dim ${className}`}>
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M5 0.5c1.6 2 3.8 3.1 3.8 5.4A3.8 3.8 0 0 1 5 9.5a3.8 3.8 0 0 1-3.8-3.6C1.2 4 2.6 3 3.3 1.6c.4 1.1 1 1.6 1.7 1.8C5.2 2.4 5.1 1.4 5 .5z" fill="currentColor" /></svg>
      Phoenix
    </span>
  );
}

export default function PhoenixTerminal() {
  const { data: markets, error: mErr } = usePhxMarkets();
  const w = useWallet();
  const wallet = w.publicKey?.toBase58() ?? null;
  const { data: acct, reload: reloadAcct } = usePhxAccount(wallet);
  const [symbol, setSymbol] = useState("SOL");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("m");
    if (q && /^[A-Za-z0-9]{1,16}$/.test(q)) setSymbol(q);
  }, []);
  const [tf, setTf] = useState<Tf>("1h");
  const [picker, setPicker] = useState(false);
  const [sheet, setSheet] = useState<null | "buy" | "sell">(null);
  const [funds, setFunds] = useState<null | "deposit" | "withdraw">(null);
  const [tab, setTab] = useState<"positions" | "orders" | "history">("positions");
  const [mview, setMview] = useState<"chart" | "book" | "trades" | "info">("chart");
  const [tx, setTx] = useState<TxView>({ state: "idle" });
  const send = usePhxSend();
  const m = markets?.find((x) => x.symbol === symbol) ?? null;
  const { data: live } = usePhxMarket(m ? m.symbol : "");
  const { data: candles } = usePhxCandles(m ? m.symbol : "", tf);
  const now = useNow(1000);

  const run: Run = async (label, fn) => {
    setTx({ state: "pending", label });
    try {
      const { sig, receipt } = await fn();
      setTx({ state: "ok", receipt: { ...receipt, sig } });
      reloadAcct();
      return true;
    } catch (e) {
      setTx({ state: "err", label, error: phxErrorText(e) });
      return false;
    }
  };
  const pick = (s: string) => { setSymbol(s); history.replaceState(null, "", `/app/phoenix?m=${s}`); };

  if (!markets) return mErr ? <Unavailable /> : <Skeleton />;
  if (!m) return <NotListed symbol={symbol} onPick={pick} markets={markets} />;

  const rows = candles ? withMas(candles, (ts) => {
    const d = new Date(ts * 1000);
    return tf === "1D" ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  }) : null;
  const span = tf === "15m" ? 96 : tf === "1h" ? 24 : tf === "4h" ? 6 : 1;
  const last = candles?.slice(-span) ?? [];
  const hi24 = last.length ? Math.max(...last.map((c) => c.high)) : null;
  const lo24 = last.length ? Math.min(...last.map((c) => c.low)) : null;
  const oiUsd = m.oiBase != null && m.mark != null ? m.oiBase * m.mark : null;
  const session = m.cls === "crypto" ? "24/7" : m.nextSession ? `Session change ${new Date(m.nextSession).toLocaleString("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })}` : "Exchange hours";
  const fundIn = 3_600_000 - (now % 3_600_000);

  const chart = (
    <div className="panel overflow-hidden lg:flex lg:h-full lg:flex-col">
      <div className="flex items-center justify-between border-b border-line px-2 py-1.5">
        <div className="flex gap-0.5">
          {TFS.map((t) => <button key={t} aria-pressed={tf === t} onClick={() => setTf(t)} className={`num h-8 rounded-full px-3 text-[12px] font-semibold ${tf === t ? "bg-ink text-bg" : "text-dim hover:text-ink"}`}>{t}</button>)}
        </div>
        <span className="hidden text-[10px] text-faint sm:inline">Phoenix candles · MA 7 / 14 / 28</span>
      </div>
      {rows && rows.length > 1 ? <CandleChart candles={rows} symbol={`${m.symbol}-PERP`} source="Phoenix" fill /> : <div className="flex h-[300px] items-center justify-center text-xs text-dim lg:h-auto lg:min-h-[300px] lg:flex-1">{rows ? "No candles for this window" : "Loading candles…"}</div>}
    </div>
  );

  const header = (
    <div className="ap flex items-center gap-2.5">
      <Link href="/app/markets?tab=phoenix" aria-label="Back to markets" className="ap-chip -ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-[19px]">‹</Link>
      <PhxLogo m={m} size={38} />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => setPicker(true)} aria-label="Switch market" className="ap-v flex min-h-[28px] items-center gap-1.5 text-[21px] font-semibold tracking-[-0.02em]">
          {m.symbol}-PERP<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M2 4l4 4 4-4z" fill="currentColor" /></svg>
        </button>
        <div className="flex min-w-0 items-center gap-1.5">
          <PhoenixTag />
          <span className="ap-k truncate text-[12px]">{m.name} · {CLASS_LABEL[m.cls]} · up to {m.maxLeverage}x</span>
        </div>
      </div>
    </div>
  );

  const stats: [string, React.ReactNode][] = [
    ["24h high", hi24 != null ? <span className="ap-up">{fmtPx(hi24)}</span> : "-"],
    ["24h low", lo24 != null ? <span className="ap-dn">{fmtPx(lo24)}</span> : "-"],
    ["24h volume", m.volume24h != null ? fmtUsd(m.volume24h, 0) : "-"],
    ["Open interest", oiUsd != null ? fmtUsd(oiUsd, 0) : "-"],
    ["Funding / 1h", m.fundingHour != null ? <><span className={m.fundingHour >= 0 ? "ap-up" : "ap-dn"}>{signed(m.fundingHour * 100, 4)}%</span> <span className="ap-v">{String(Math.floor(fundIn / 60000)).padStart(2, "0")}:{String(Math.floor((fundIn % 60000) / 1000)).padStart(2, "0")}</span></> : "-"],
    ["Funding / year", m.fundingYear != null ? <span className={m.fundingYear >= 0 ? "ap-up" : "ap-dn"}>{pct(m.fundingYear)}</span> : "-"],
    ["Fees", `${(m.takerFee * 100).toFixed(3)}% / ${(m.makerFee * 100).toFixed(3)}%`],
    ["Hours", session],
  ];

  const tabsEl = (
    <div className="panel">
      <Tabs id="phx-acct" value={tab} onChange={setTab} items={[["positions", `Positions${acct?.positions.length ? ` (${acct.positions.length})` : ""}`], ["orders", `Open orders${acct?.orders.length ? ` (${acct.orders.length})` : ""}`], ["history", "Trade history"]] as const} />
      <div className="p-2 sm:p-3">
        {!wallet ? <Empty line="Connect a wallet to see your Phoenix positions and orders." cta="Connect wallet" onCta={() => w.openConnect()} />
          : !acct ? <div className="py-8 text-center text-[12px] text-dim">Loading your Phoenix account…</div>
          : !acct.registered ? <Empty line="Activate your Phoenix account to trade these markets from Stoq." />
          : tab === "positions" ? <Positions acct={acct} markets={markets} run={run} send={send} onPick={pick} />
          : tab === "orders" ? <Orders acct={acct} run={run} send={send} />
          : <History acct={acct} markets={markets} />}
      </div>
    </div>
  );

  const ticket = (side: "buy" | "sell", after?: () => void) => (
    <Ticket m={m} acct={acct} wallet={wallet} initialSide={side} run={async (l, f) => { const ok = await run(l, f); if (ok) after?.(); return ok; }} send={send} onFunds={setFunds} />
  );

  return (
    <div className="phx-terminal space-y-2.5 pb-4 lg:pb-0">
      {header}
      <div className="ap">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 lg:flex lg:items-start lg:gap-8">
          <div className="min-w-0 shrink-0">
            <div className="ap-k text-[11.5px]">Mark · Phoenix <span className="live-dot ap-dot-up ml-1 inline-block h-1.5 w-1.5 rounded-full" /></div>
            <motion.div key={m.mark?.toFixed(4)} initial={{ opacity: 0.5 }} animate={{ opacity: 1 }} className={`num mt-1 text-[38px] font-semibold leading-none tracking-[-0.03em] ${tone(m.change24h)}`}>{fmtPx(m.mark)}</motion.div>
            <div className={`num mt-1.5 text-[12.5px] ${tone(m.change24h)}`}>{pct(m.change24h)} <span className="ap-k">24h</span></div>
          </div>
          <div className="grid min-w-[128px] grid-cols-[auto_auto] content-start gap-x-3 gap-y-1 text-[11.5px] lg:hidden">
            <span className="ap-k">High</span><span className="num ap-up text-right">{hi24 != null ? fmtPx(hi24) : "-"}</span>
            <span className="ap-k">Low</span><span className="num ap-dn text-right">{lo24 != null ? fmtPx(lo24) : "-"}</span>
            <span className="ap-k">Volume</span><span className="num ap-v text-right">{fmtCompact(m.volume24h)}</span>
          </div>
          <div className="hidden min-w-0 flex-wrap content-start gap-x-5 gap-y-2.5 pt-1 text-[11.5px] lg:flex">
            {stats.map(([k, v]) => <div key={k}><div className="ap-k">{k}</div><div className="ap-v num mt-0.5 text-[13px] font-medium">{v}</div></div>)}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2.5 text-[11.5px] lg:hidden">
          {stats.slice(3).map(([k, v], i) => <div key={k} className={i % 3 === 2 ? "text-right" : ""}><div className="ap-k">{k}</div><div className="ap-v num mt-0.5 truncate text-[13px] font-medium">{v}</div></div>)}
        </div>
      </div>

      <div role="tablist" className="ap ap-rule flex gap-6 border-b lg:hidden">
        {([["chart", "Chart"], ["book", "Order book"], ["trades", "Trades"], ["info", "Info"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={mview === k} onClick={() => setMview(k)} className={`relative min-h-[44px] text-[14.5px] font-semibold ${mview === k ? "ap-v" : "ap-k"}`}>{l}{mview === k && <motion.span layoutId="phx-mv" className="ap-tab-bar absolute inset-x-0 -bottom-px h-[2px] rounded-full" />}</button>
        ))}
      </div>

      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_280px_340px]">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className={mview === "chart" ? "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col" : "hidden lg:flex lg:min-h-0 lg:flex-1 lg:flex-col"}>{chart}</div>
          <div className={`lg:hidden ${mview === "book" ? "" : "hidden"}`}><Book book={live?.book ?? null} m={m} /></div>
          <div className={`lg:hidden ${mview === "trades" ? "" : "hidden"}`}><Trades fills={live?.fills ?? null} m={m} /></div>
          <div className={`lg:hidden ${mview === "info" ? "" : "hidden"}`}><Contract m={m} /></div>
          {tabsEl}
        </div>
        <div className="hidden min-w-0 lg:flex lg:flex-col">
          <Depth book={live?.book ?? null} fills={live?.fills ?? null} m={m} />
        </div>
        <div className="hidden lg:flex lg:flex-col lg:gap-2.5">
          <div className="panel p-3">{ticket("buy")}</div>
          <AccountCard acct={acct} wallet={wallet} onFunds={setFunds} />
          <Contract m={m} stretch />
        </div>
      </div>

      <div className="ap ap-bar fixed inset-x-0 above-dock z-30 px-3 pb-2 pt-2 lg:hidden">
        <div className="ap-bar-in mx-auto grid max-w-[520px] grid-cols-2 gap-2 rounded-full p-1.5">
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => setSheet("buy")} className="ap-buy h-12 rounded-full text-[16px] font-semibold">Buy / Long</motion.button>
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => setSheet("sell")} className="ap-sell h-12 rounded-full text-[16px] font-semibold">Sell / Short</motion.button>
        </div>
      </div>
      <BottomSheet open={sheet !== null} onClose={() => setSheet(null)}>
        <div className="mb-3 flex items-center gap-2"><PhxLogo m={m} size={22} /><span className="num text-sm font-bold text-ink">{m.symbol}-PERP</span><PhoenixTag /><span className="num ml-auto text-sm text-ink">{fmtPx(m.mark)}</span></div>
        {sheet && ticket(sheet, () => setSheet(null))}
        <div className="mt-3"><AccountCard acct={acct} wallet={wallet} onFunds={(k) => { setSheet(null); setFunds(k); }} /></div>
      </BottomSheet>
      <FundsSheet kind={funds} onClose={() => setFunds(null)} acct={acct} run={run} send={send} />
      <MarketPicker open={picker} onClose={() => setPicker(false)} markets={markets} current={m.symbol} onPick={(s) => { pick(s); setPicker(false); }} />
      <TxSheet tx={tx} onClose={() => setTx({ state: "idle" })} txUrl={solscanTx} />
    </div>
  );
}

/** live Phoenix order book: asks over bids with cumulative depth bars */
/** desktop middle column: the book and the tape share one panel, like the Stoq perps quotes panel */
function Depth({ book, fills, m }: { book: PhxBook | null; fills: PhxFill[] | null; m: PhxMarket }) {
  const [v, setV] = useState<"book" | "trades">("book");
  const ref = useRef<HTMLDivElement | null>(null);
  const [extra, setExtra] = useState(0);
  const shown = v === "book" ? Math.min(book?.asks.length ?? 0, book?.bids.length ?? 0, 11 + extra) : Math.min(fills?.length ?? 0, 30 + extra);
  // grow the level count until the panel is within one row pair of the column bottom, without passing it
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const col = el.parentElement;
    const rowEl = col?.parentElement;
    if (!col || !rowEl) return;
    const id = requestAnimationFrame(() => {
      const target = rowEl.getBoundingClientRect().bottom;
      const panel = el.firstElementChild as HTMLElement | null;
      if (!panel) return;
      // the stretched panel always ends at the column bottom, so measure where its content ends instead
      const kids = [...panel.children].flatMap((c) => (c.children.length && c.querySelector("[data-phx-row]") ? [...c.children] : [c])) as HTMLElement[];
      const contentBottom = Math.max(...kids.map((c) => c.getBoundingClientRect().bottom));
      const gap = target - contentBottom;
      const rows = panel.querySelectorAll("[data-phx-row]");
      const rowH = rows.length ? rows[0].getBoundingClientRect().height : 22;
      const unit = v === "book" ? rowH * 2 : rowH;
      const step = Math.floor((gap + 1) / unit);
      if (step > 0 && shown < (v === "book" ? Math.min(book?.asks.length ?? 0, book?.bids.length ?? 0) : (fills?.length ?? 0))) setExtra((e) => e + step);
      else if (step < 0 && extra > 0) setExtra((e) => Math.max(0, e + step));
    });
    return () => cancelAnimationFrame(id);
  });
  useEffect(() => setExtra(0), [v, m.symbol]);
  const head = (
    <span className="flex gap-3">
      {([["book", "Order book"], ["trades", "Trades"]] as const).map(([k, l]) => (
        <button key={k} onClick={() => setV(k)} className={`relative ${v === k ? "text-ink" : "text-dim hover:text-ink"}`}>{l}{v === k && <motion.span layoutId="phx-depth" className="absolute inset-x-0 -bottom-[9px] h-[2px] rounded bg-lime" />}</button>
      ))}
    </span>
  );
  return (
    <div ref={ref} className="flex min-h-0 flex-1 flex-col">
      {v === "book" ? <Book book={book} m={m} depth={11 + extra} head={head} stretch /> : <Trades fills={fills} m={m} head={head} limit={30 + extra} stretch />}
    </div>
  );
}

function Book({ book, m, depth = 9, head, stretch = false }: { book: PhxBook | null; m: PhxMarket; depth?: number; head?: React.ReactNode; stretch?: boolean }) {
  const n = depth;
  const asks = book ? book.asks.slice(0, n) : [];
  const bids = book ? book.bids.slice(0, n) : [];
  const cum = (xs: [number, number][]) => xs.reduce<number[]>((a, [, s]) => [...a, (a[a.length - 1] ?? 0) + s], []);
  const ca = cum(asks), cb = cum(bids);
  const max = Math.max(ca[ca.length - 1] ?? 0, cb[cb.length - 1] ?? 0, 1e-12);
  const spread = asks[0] && bids[0] ? asks[0][0] - bids[0][0] : null;
  const mid = asks[0] && bids[0] ? (asks[0][0] + bids[0][0]) / 2 : null;
  return (
    <div className={`panel overflow-hidden ${stretch ? "flex flex-1 flex-col" : ""}`}>
      <div className="flex items-center justify-between border-b border-line px-3 py-2 text-[12px] font-semibold text-ink">
        <span>{head ?? "Order book"}</span>
        <span className="text-[10px] font-normal text-faint">{book ? `slot ${book.slot.toLocaleString("en-US")}` : ""}</span>
      </div>
      {!book ? <div className="py-10 text-center text-[11px] text-dim">Loading the Phoenix book…</div> : (
        <div className="text-[11px]">
          <div className="grid grid-cols-[1fr_1fr_1fr] px-3 py-1.5 text-[10px] text-faint"><span>Price (USD)</span><span className="text-right">Size ({m.symbol})</span><span className="text-right">Total ({m.symbol})</span></div>
          {asks.map(([px, sz], i) => ({ px, sz, c: ca[i] })).reverse().map((r) => (
            <div key={`a${r.px}`} data-phx-row className="relative grid grid-cols-[1fr_1fr_1fr] px-3 py-[3px]">
              <span className="absolute inset-y-0 right-0 bg-down/10" style={{ width: `${(r.c / max) * 100}%` }} />
              <span className="num relative text-down">{fmtPx(r.px)}</span><span className="num relative text-right text-ink">{fmtUnits(r.sz, m.lot)}</span><span className="num relative text-right text-dim">{compactUnits(r.c)}</span>
            </div>
          ))}
          <div className="flex items-center justify-between border-y border-line bg-surface-2/50 px-3 py-2">
            <span className="num text-[15px] font-semibold text-ink">{fmtPx(mid ?? m.mark)}</span>
            <span className="num text-[10px] text-faint">{spread != null && mid ? `spread ${fmtPx(spread)} · ${((spread / mid) * 10_000).toFixed(1)} bps` : "No two sided quote"}</span>
          </div>
          {bids.map(([px, sz], i) => (
            <div key={`b${px}`} className="relative grid grid-cols-[1fr_1fr_1fr] px-3 py-[3px]">
              <span className="absolute inset-y-0 right-0 bg-up/10" style={{ width: `${(cb[i] / max) * 100}%` }} />
              <span className="num relative text-up">{fmtPx(px)}</span><span className="num relative text-right text-ink">{fmtUnits(sz, m.lot)}</span><span className="num relative text-right text-dim">{compactUnits(cb[i])}</span>
            </div>
          ))}
          <div className="flex items-center justify-end gap-1 px-3 py-2 text-[10px] text-faint">Live from Phoenix on Solana<Info title="Phoenix order book" size={14}><p>These are resting orders on Phoenix, a fully onchain order book exchange on Solana. Market orders from Stoq fill against this book and Phoenix's spline liquidity at the best available price.</p></Info></div>
        </div>
      )}
    </div>
  );
}

function Trades({ fills, m, head, limit = 24, stretch = false }: { fills: PhxFill[] | null; m: PhxMarket; head?: React.ReactNode; limit?: number; stretch?: boolean }) {
  const list = (fills ?? []).slice(0, limit);
  const max = Math.max(1e-12, ...list.map((f) => f.size));
  return (
    <div className={`panel overflow-hidden ${stretch ? "flex flex-1 flex-col" : ""}`}>
      <div className="border-b border-line px-3 py-2 text-[12px] font-semibold text-ink">{head ?? "Recent trades"}</div>
      <div className="px-3 py-2">
        <div className="grid grid-cols-[1fr_1fr_auto] pb-1 text-[10px] text-faint"><span>Price</span><span className="text-right">Size ({m.symbol})</span><span className="w-10 text-right">Time</span></div>
        {!fills ? <div className="py-6 text-center text-[11px] text-dim">Loading trades…</div> : !list.length ? <div className="py-6 text-center text-[11px] text-dim">No recent fills on this market</div> : (
          <AnimatePresence initial={false}>
            {list.map((f) => (
              <motion.div key={f.sig + f.price + f.size} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} data-phx-row className="num relative grid grid-cols-[1fr_1fr_auto] py-[3px] text-[11px]">
                <span className={`absolute inset-y-0 right-0 ${f.side === "buy" ? "bg-up/10" : "bg-down/10"}`} style={{ width: `${(f.size / max) * 100}%` }} />
                <a href={solscanTx(f.sig)} target="_blank" rel="noreferrer" className={`relative ${f.side === "buy" ? "text-up" : "text-down"}`}>{fmtPx(f.price)}</a>
                <span className="relative text-right text-ink">{fmtUnits(f.size, m.lot)}</span>
                <span className="relative w-10 text-right text-faint">{timeAgo(f.ts)}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function Contract({ m, stretch = false }: { m: PhxMarket; stretch?: boolean }) {
  const rows: [string, string][] = [
    ["Venue", "Phoenix perps, Solana mainnet"],
    ["Contract", `${m.symbol}-PERP, settled in USDC`],
    ["Max leverage", `${m.maxLeverage}x`],
    ["Minimum size", `${fmtUnits(m.lot, m.lot)} ${m.symbol}`],
    ["Taker / maker fee", `${(m.takerFee * 100).toFixed(3)}% / ${(m.makerFee * 100).toFixed(3)}%`],
    ["Funding", "Paid every hour"],
  ];
  return (
    <div className={`panel p-3 ${stretch ? "lg:flex-1" : ""}`}>
      <div className="mb-1 flex items-center justify-between text-[12.5px] font-semibold text-ink"><span>Contract</span><a href={`${PHOENIX_APP}/${m.symbol}`} target="_blank" rel="noreferrer" className="text-[11px] font-medium text-dim hover:text-ink">View on Phoenix ↗</a></div>
      <div className="divide-y divide-line text-[12px]">
        {rows.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-3 py-1.5"><span className="text-dim">{k}</span><span className="num truncate text-right text-ink">{v}</span></div>)}
      </div>
    </div>
  );
}

const SLIPS = [50, 100, 200] as const;

function Ticket({ m, acct, wallet, initialSide, run, send, onFunds }: { m: PhxMarket; acct: PhxAccount | null; wallet: string | null; initialSide: "buy" | "sell"; run: Run; send: ReturnType<typeof usePhxSend>; onFunds: (k: "deposit" | "withdraw") => void }) {
  const w = useWallet();
  const [side, setSide] = useState(initialSide);
  const [usd, setUsd] = useState("");
  const [slip, setSlip] = useState<(typeof SLIPS)[number]>(100);
  useEffect(() => setSide(initialSide), [initialSide]);
  useEffect(() => setUsd(""), [m.symbol]);
  const long = side === "buy";
  const mark = m.mark ?? 0;
  const notionalIn = Math.max(0, Number(usd) || 0);
  const lots = mark > 0 ? Math.floor(notionalIn / mark / m.lot + 1e-9) : 0;
  const units = lots * m.lot;
  const notional = units * mark;
  const margin = notional / m.maxLeverage;
  const fee = notional * m.takerFee;
  const power = acct ? acct.available * m.maxLeverage : 0;
  const minUsd = m.lot * mark;
  const pos = acct?.positions.find((p) => p.symbol === m.symbol);
  const setShare = (f: number) => setUsd(power > 0 ? String(Math.floor(power * f * 0.98 * 100) / 100) : "");

  let action: { label: string; onClick?: () => void; disabled?: boolean };
  if (!wallet) action = { label: "Connect wallet", onClick: () => w.openConnect() };
  else if (!acct) action = { label: "Loading account…", disabled: true };
  else if (!acct.registered) action = {
    label: "Activate Phoenix account",
    onClick: () => run("Activate Phoenix account", async () => ({ sig: await send({ op: "register" }), receipt: { title: "Phoenix account active", symbol: m.symbol, tone: "neutral", lines: [["Account", "Phoenix cross margin"], ["Next step", "Deposit USDC"]] } })),
  };
  else if (acct.collateral <= 0 && acct.positions.length === 0) action = { label: "Deposit USDC to trade", onClick: () => onFunds("deposit") };
  else if (!m.active || mark <= 0) action = { label: "Market unavailable", disabled: true };
  else if (notionalIn <= 0) action = { label: "Enter a size", disabled: true };
  else if (lots < 1) action = { label: `Minimum ${fmtUsd(minUsd)}`, disabled: true };
  else if (margin + fee > acct.available) action = { label: "Not enough margin", disabled: true };
  else action = {
    label: `${long ? "Buy / Long" : "Sell / Short"} ${m.symbol}`,
    onClick: () => run(`${long ? "Long" : "Short"} ${m.symbol} on Phoenix`, async () => {
      const sig = await send({ op: "order", symbol: m.symbol, side, baseUnits: units.toFixed(decimalsOf(m.lot)), slippageBps: slip, reduceOnly: false });
      setUsd("");
      return { sig, receipt: { title: `${long ? "Long" : "Short"} ${m.symbol} filled on Phoenix`, symbol: m.symbol, tone: long ? "long" : "short", lines: [["Size", `${fmtUnits(units, m.lot)} ${m.symbol}`], ["Notional", fmtUsd(notional)], ["Est. entry", fmtPx(mark)], ["Margin used", fmtUsd(margin)], ["Taker fee", fmtUsd(fee)], ["Max slippage", `${(slip / 100).toFixed(1)}%`]] } };
    }),
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 rounded-full bg-surface-3 p-1">
        <button onClick={() => setSide("buy")} className={`h-9 rounded-full text-[13px] font-semibold transition-all ${long ? "bg-up on-up" : "text-dim hover:text-ink"}`}>Long</button>
        <button onClick={() => setSide("sell")} className={`h-9 rounded-full text-[13px] font-semibold transition-all ${!long ? "bg-down text-white" : "text-dim hover:text-ink"}`}>Short</button>
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="flex items-center gap-1 text-dim">Market order<Info title="Phoenix market orders" size={13}><p>Your order fills right away on Phoenix at the best price on its book, never worse than your max slippage. Phoenix accounts use cross margin, so every position shares your USDC collateral.</p></Info></span>
        <span className="num text-dim">up to {m.maxLeverage}x</span>
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-dim">Available margin</span>
        <span className="num font-semibold text-ink">{!wallet ? "Connect wallet" : !acct ? "…" : acct.registered ? `${fmtUsd(acct.available).replace("$", "")} USDC` : "Not active"}</span>
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-dim">Position</span>
        <span className="num text-ink">{pos ? <span className={pos.size > 0 ? "text-up" : "text-down"}>{pos.size > 0 ? "Long" : "Short"} {fmtUnits(Math.abs(pos.size), m.lot)} {m.symbol}</span> : "None"}</span>
      </div>
      <label className="block">
        <span className="mb-1 block text-[11px] text-dim">Size (USD)</span>
        <div className="flex items-center rounded-xl border border-line-2 bg-surface-2 px-3 focus-within:border-lime/60">
          <input inputMode="decimal" value={usd} onChange={(e) => setUsd(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={`Min ${fmtUsd(minUsd)}`} className="num h-11 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint" />
          <span className="text-[12px] text-dim">USD</span>
        </div>
      </label>
      <div className="grid grid-cols-4 gap-1.5">
        {[0.25, 0.5, 0.75, 1].map((f) => <button key={f} disabled={power <= 0} onClick={() => setShare(f)} className="h-8 rounded-lg border border-line-2 text-[11.5px] font-semibold text-dim hover:text-ink disabled:opacity-40">{f * 100}%</button>)}
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-dim">Max slippage</span>
        <span className="flex gap-1">{SLIPS.map((b) => <button key={b} onClick={() => setSlip(b)} className={`num h-7 rounded-full px-2.5 text-[11px] font-semibold ${slip === b ? "bg-ink text-bg" : "border border-line-2 text-dim hover:text-ink"}`}>{(b / 100).toFixed(1)}%</button>)}</span>
      </div>
      <div className="space-y-1 rounded-xl bg-surface-2/60 px-3 py-2 text-[11.5px]">
        <Row k="Order size" v={units > 0 ? `${fmtUnits(units, m.lot)} ${m.symbol}` : "-"} />
        <Row k="Notional" v={notional > 0 ? fmtUsd(notional) : "-"} />
        <Row k="Margin needed" v={notional > 0 ? fmtUsd(margin) : "-"} />
        <Row k="Taker fee" v={notional > 0 ? fmtUsd(fee, 4) : "-"} />
        <Row k={long ? "Funding, longs pay / 1h" : "Funding, shorts get / 1h"} v={m.fundingHour != null ? `${(m.fundingHour * 100).toFixed(4)}%` : "-"} />
      </div>
      <motion.button whileTap={action.disabled ? undefined : { scale: 0.98 }} disabled={action.disabled} onClick={action.onClick}
        className={`h-12 w-full rounded-full text-[15px] font-semibold disabled:opacity-50 ${!wallet || !acct?.registered || action.label.startsWith("Deposit") ? "btn btn-lime" : long ? "bg-up on-up" : "bg-down text-white"}`}>
        {action.label}
      </motion.button>
      {wallet && acct && !acct.registered && <p className="text-center text-[10.5px] leading-snug text-faint">One signature creates your Phoenix trader account. Your wallet pays the Solana account rent, about 0.04 SOL.</p>}
    </div>
  );
}

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex items-center justify-between gap-3"><span className="text-dim">{k}</span><span className="num text-ink">{v}</span></div>;

function AccountCard({ acct, wallet, onFunds }: { acct: PhxAccount | null; wallet: string | null; onFunds: (k: "deposit" | "withdraw") => void }) {
  if (!wallet || !acct || !acct.registered) return null;
  return (
    <div className="panel p-3">
      <div className="mb-2 flex items-center justify-between"><span className="text-[12.5px] font-semibold text-ink">Phoenix account</span><span className="text-[10.5px] capitalize text-faint">{acct.riskTier ? `Risk: ${acct.riskTier}` : "Cross margin"}</span></div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11.5px]">
        <div><div className="text-dim">Equity</div><div className="num mt-0.5 text-[14px] font-semibold text-ink">{fmtUsd(acct.equity)}</div></div>
        <div className="text-right"><div className="text-dim">Unrealized PnL</div><div className={`num mt-0.5 text-[14px] font-semibold ${acct.upnl >= 0 ? "text-up" : "text-down"}`}>{acct.upnl >= 0 ? "+" : "-"}{fmtUsd(Math.abs(acct.upnl))}</div></div>
        <div><div className="text-dim">Available</div><div className="num mt-0.5 text-ink">{fmtUsd(acct.available)}</div></div>
        <div className="text-right"><div className="text-dim">Margin in use</div><div className="num mt-0.5 text-ink">{fmtUsd(acct.initialMargin)}</div></div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => onFunds("deposit")} className="btn btn-lime h-9 text-xs">Deposit</button>
        <button onClick={() => onFunds("withdraw")} className="btn btn-line h-9 text-xs">Withdraw</button>
      </div>
    </div>
  );
}

function FundsSheet({ kind, onClose, acct, run, send }: { kind: null | "deposit" | "withdraw"; onClose: () => void; acct: PhxAccount | null; run: Run; send: ReturnType<typeof usePhxSend> }) {
  const [amt, setAmt] = useState("");
  useEffect(() => setAmt(""), [kind]);
  const dep = kind === "deposit";
  const max = acct ? (dep ? acct.wallet.usdc ?? 0 : acct.withdrawable) : 0;
  const n = Number(amt) || 0;
  const problem = !acct ? "Loading…" : n <= 0 ? "Enter an amount" : n > max + 1e-9 ? (dep ? "More than your wallet USDC" : "More than you can withdraw") : dep && (acct.wallet.sol ?? 0) < 0.003 ? "Add a little SOL for fees" : null;
  const go = async () => {
    const ok = await run(dep ? "Deposit USDC to Phoenix" : "Withdraw USDC from Phoenix", async () => ({
      sig: await send({ op: kind, amount: n }),
      receipt: { title: dep ? "USDC deposited to Phoenix" : "USDC withdrawn from Phoenix", symbol: "USDC", tone: "neutral", lines: [["Amount", fmtUsd(n)], [dep ? "From" : "To", "Your wallet"]] },
    }));
    if (ok) onClose();
  };
  return (
    <BottomSheet open={kind !== null} onClose={onClose} always title={dep ? "Deposit USDC to Phoenix" : "Withdraw USDC from Phoenix"}>
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[12px]"><span className="text-dim">{dep ? "Wallet USDC (Solana mainnet)" : "Withdrawable"}</span><span className="num text-ink">{acct ? fmtUsd(max) : "…"}</span></div>
        <div className="flex items-center rounded-xl border border-line-2 bg-surface-2 px-3 focus-within:border-lime/60">
          <input inputMode="decimal" autoFocus value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" className="num h-12 min-w-0 flex-1 bg-transparent text-[18px] text-ink outline-none placeholder:text-faint" />
          <button onClick={() => setAmt(String(Math.floor(max * 1e6) / 1e6))} className="mr-2 text-[12px] font-semibold text-lime">Max</button>
          <span className="text-[13px] text-dim">USDC</span>
        </div>
        <p className="text-[11px] leading-snug text-faint">{dep ? "USDC moves from your wallet into your Phoenix account as cross margin for every Phoenix market." : "Withdrawals keep your open positions healthy. Phoenix may queue large withdrawals briefly."}</p>
        <button disabled={!!problem} onClick={go} className="btn btn-lime h-12 w-full disabled:opacity-50">{problem ?? (dep ? `Deposit ${fmtUsd(n)}` : `Withdraw ${fmtUsd(n)}`)}</button>
      </div>
    </BottomSheet>
  );
}

function Positions({ acct, markets, run, send, onPick }: { acct: PhxAccount; markets: PhxMarket[]; run: Run; send: ReturnType<typeof usePhxSend>; onPick: (s: string) => void }) {
  if (!acct.positions.length) return <Empty line="No open Phoenix positions." />;
  const close = (sym: string, size: number) => {
    const m = markets.find((x) => x.symbol === sym);
    if (!m) return;
    const side = size > 0 ? "sell" : "buy";
    run(`Close ${sym} ${size > 0 ? "long" : "short"}`, async () => ({
      sig: await send({ op: "order", symbol: sym, side, baseUnits: Math.abs(size).toFixed(decimalsOf(m.lot)), slippageBps: 200, reduceOnly: true }),
      receipt: { title: `${sym} ${size > 0 ? "long" : "short"} closed`, symbol: sym, tone: "neutral", lines: [["Closed", `${fmtUnits(Math.abs(size), m.lot)} ${sym}`], ["Est. exit", fmtPx(m.mark)], ["Order", "Reduce only, max 2% slippage"]] },
    }));
  };
  return (
    <div className="overflow-x-auto">
      <div className="hidden min-w-[640px] grid-cols-[1.3fr_1fr_1fr_1fr_1fr_1fr_auto] gap-x-3 px-2 pb-1.5 text-[10.5px] text-faint md:grid">
        <span>Market</span><span className="text-right">Size</span><span className="text-right">Entry</span><span className="text-right">Mark</span><span className="text-right">Liq. price</span><span className="text-right">PnL</span><span className="w-16" />
      </div>
      {acct.positions.map((p) => {
        const m = markets.find((x) => x.symbol === p.symbol);
        const lot = m?.lot ?? 0.001;
        return (
          <div key={p.symbol} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-line px-2 py-2.5 text-[12px] last:border-0 md:min-w-[640px] md:grid-cols-[1.3fr_1fr_1fr_1fr_1fr_1fr_auto]">
            <button onClick={() => onPick(p.symbol)} className="flex min-w-0 items-center gap-2 text-left">
              {m && <PhxLogo m={m} size={24} />}
              <span className="min-w-0"><span className="block truncate font-semibold text-ink">{p.symbol}-PERP</span><span className={`text-[11px] ${p.size > 0 ? "text-up" : "text-down"}`}>{p.size > 0 ? "Long" : "Short"}</span></span>
            </button>
            <span className={`num text-right md:order-none ${(p.upnl ?? 0) >= 0 ? "text-up" : "text-down"} md:hidden`}>{p.upnl == null ? "-" : `${p.upnl >= 0 ? "+" : "-"}${fmtUsd(Math.abs(p.upnl))}`}</span>
            <span className="num text-dim md:text-right md:text-ink">{fmtUnits(Math.abs(p.size), lot)} <span className="md:hidden">· {fmtUsd(p.value)}</span></span>
            <span className="num hidden text-right text-ink md:block">{fmtPx(p.entry)}</span>
            <span className="num hidden text-right text-ink md:block">{fmtPx(p.mark)}</span>
            <span className="num hidden text-right text-ink md:block">{p.liq != null ? fmtPx(p.liq) : "-"}</span>
            <span className={`num hidden text-right md:block ${(p.upnl ?? 0) >= 0 ? "text-up" : "text-down"}`}>{p.upnl == null ? "-" : `${p.upnl >= 0 ? "+" : "-"}${fmtUsd(Math.abs(p.upnl))}`}</span>
            <span className="text-right md:w-16"><button onClick={() => close(p.symbol, p.size)} className="btn btn-line h-8 px-3 text-[11.5px]">Close</button></span>
          </div>
        );
      })}
    </div>
  );
}

function Orders({ acct, run, send }: { acct: PhxAccount; run: Run; send: ReturnType<typeof usePhxSend> }) {
  if (!acct.orders.length) return <Empty line="No resting Phoenix orders." />;
  const syms = [...new Set(acct.orders.map((o) => o.symbol))];
  return (
    <div className="space-y-2">
      {syms.map((s) => (
        <div key={s} className="rounded-xl border border-line">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="text-[12.5px] font-semibold text-ink">{s}-PERP</span>
            <button onClick={() => run(`Cancel ${s} orders`, async () => ({ sig: await send({ op: "cancel-all", symbol: s }), receipt: { title: `${s} orders cancelled`, symbol: s, tone: "neutral", lines: [["Cancelled", `${acct.orders.filter((o) => o.symbol === s).length} resting`]] } }))} className="btn btn-line h-8 px-3 text-[11.5px]">Cancel all</button>
          </div>
          {acct.orders.filter((o) => o.symbol === s).map((o) => (
            <div key={o.id} className="grid grid-cols-[auto_1fr_1fr] gap-3 px-3 py-2 text-[12px]">
              <span className={o.side === "buy" ? "text-up" : "text-down"}>{o.side === "buy" ? "Buy" : "Sell"}{o.reduceOnly ? " · reduce" : ""}</span>
              <span className="num text-right text-ink">{fmtPx(o.price)}</span>
              <span className="num text-right text-dim">{o.remaining} {s}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function History({ acct, markets }: { acct: PhxAccount; markets: PhxMarket[] }) {
  if (!acct.trades.length) return <Empty line="No Phoenix trades yet." />;
  return (
    <div>
      {acct.trades.map((t) => {
        const m = markets.find((x) => x.symbol === t.symbol);
        return (
          <a key={t.sig + t.ts + t.delta} href={solscanTx(t.sig)} target="_blank" rel="noreferrer" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-2 py-2 text-[12px] last:border-0 hover:bg-surface-2/50">
            <span className="flex min-w-0 items-center gap-2">
              {m && <PhxLogo m={m} size={22} />}
              <span className="min-w-0"><span className="block truncate text-ink"><span className={t.delta >= 0 ? "text-up" : "text-down"}>{t.delta >= 0 ? "Buy" : "Sell"}</span> {fmtUnits(Math.abs(t.delta), m?.lot ?? 0.0001)} {t.symbol} at {fmtPx(t.price)}</span><span className="text-[11px] text-faint">{timeAgo(t.ts)} ago · {short(t.sig, 4, 4)}</span></span>
            </span>
            <span className={`num text-right ${t.pnl >= 0 ? "text-up" : "text-down"}`}>{t.pnl === 0 ? <span className="text-faint">Opened</span> : `${t.pnl > 0 ? "+" : "-"}${fmtUsd(Math.abs(t.pnl), 4)}`}</span>
          </a>
        );
      })}
    </div>
  );
}

function Empty({ line, cta, onCta }: { line: string; cta?: string; onCta?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <p className="text-[12.5px] text-dim">{line}</p>
      {cta && <button onClick={onCta} className="btn btn-lime h-9 px-5 text-xs">{cta}</button>}
    </div>
  );
}

const PICK_TABS: [PhxClass | "all", string][] = [["all", "All"], ["stocks", "Stocks"], ["crypto", "Crypto"], ["commodities", "Commodities"], ["fx", "FX"]];

/** every Phoenix market: search, class filter, sorted by 24h volume */
export function MarketPicker({ open, onClose, markets, current, onPick }: { open: boolean; onClose: () => void; markets: PhxMarket[]; current?: string; onPick: (s: string) => void }) {
  const [q, setQ] = useState("");
  const [cls, setCls] = useState<PhxClass | "all">("all");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return markets.filter((m) => m.active && (s ? m.symbol.toLowerCase().includes(s) || m.name.toLowerCase().includes(s) : cls === "all" || m.cls === cls))
      .sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0));
  }, [markets, q, cls]);
  return (
    <BottomSheet open={open} onClose={onClose} always title="Phoenix perps">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search markets" className="mb-2 h-10 w-full rounded-full border border-line-2 bg-surface-2 px-4 text-[13px] text-ink outline-none placeholder:text-faint focus:border-lime/60" />
      <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto">
        {PICK_TABS.map(([k, l]) => <button key={k} onClick={() => setCls(k)} className={`h-8 shrink-0 rounded-full px-3 text-[12px] font-semibold ${cls === k ? "bg-ink text-bg" : "bg-surface-3 text-dim hover:text-ink"}`}>{l}</button>)}
      </div>
      <div className="max-h-[55svh] overflow-y-auto lg:max-h-[60vh]">
        {list.map((m) => (
          <button key={m.symbol} onClick={() => onPick(m.symbol)} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2/70 ${m.symbol === current ? "bg-surface-2/70" : ""}`}>
            <span className="flex min-w-0 items-center gap-2.5">
              <PhxLogo m={m} size={30} />
              <span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold text-ink">{m.symbol}-PERP <span className="ml-1 rounded-full bg-surface-3 px-1.5 text-[10px] font-medium text-dim">{m.maxLeverage}x</span></span><span className="block truncate text-[11.5px] text-dim">{m.name} · Vol {fmtCompact(m.volume24h)}</span></span>
            </span>
            <span className="text-right"><span className="num block text-[13px] text-ink">{fmtPx(m.mark)}</span><span className={`num text-[11.5px] ${m.change24h == null ? "text-faint" : m.change24h >= 0 ? "text-up" : "text-down"}`}>{pct(m.change24h)}</span></span>
          </button>
        ))}
        {!list.length && <p className="py-8 text-center text-[12px] text-dim">No Phoenix market matches.</p>}
      </div>
    </BottomSheet>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2.5">
      <div className="h-12 w-64 animate-pulse rounded-2xl bg-surface-2" />
      <div className="h-16 w-full animate-pulse rounded-2xl bg-surface-2" />
      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_280px_340px]">
        <div className="h-[340px] animate-pulse rounded-[24px] bg-surface-2" />
        <div className="hidden h-[340px] animate-pulse rounded-[24px] bg-surface-2 lg:block" />
        <div className="hidden h-[340px] animate-pulse rounded-[24px] bg-surface-2 lg:block" />
      </div>
    </div>
  );
}

function Unavailable() {
  return <div className="panel p-6 text-center text-[13px] text-dim">{PHX_GENERIC}</div>;
}

function NotListed({ symbol, onPick, markets }: { symbol: string; onPick: (s: string) => void; markets: PhxMarket[] }) {
  const top = [...markets].filter((m) => m.active).sort((a, b) => (b.volume24h ?? 0) - (a.volume24h ?? 0)).slice(0, 6);
  return (
    <div className="panel p-6 text-center">
      <p className="text-[14px] font-semibold text-ink">{symbol} is not listed on Phoenix</p>
      <p className="mt-1 text-[12.5px] text-dim">Pick one of Phoenix's most traded markets.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">{top.map((m) => <button key={m.symbol} onClick={() => onPick(m.symbol)} className="btn btn-line h-9 px-4 text-xs">{m.symbol}-PERP</button>)}</div>
    </div>
  );
}
