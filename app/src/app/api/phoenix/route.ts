import { NextRequest, NextResponse } from "next/server";
import { BASE58_KEY, clientIp, rateLimit, tooMany } from "@/lib/security";
import { PHX_TFS, PHX_UNAVAILABLE, forgetAccount, isSymbol, phxAccount, phxBook, phxCandles, phxFills, phxMarkets, type PhxTf } from "@/lib/phoenix/server";
import { buildCancelAll, buildDeposit, buildMarketOrder, buildRegister, buildWithdraw, sendRegister } from "@/lib/phoenix/tx";

/**
 * Phoenix perps (Solana mainnet). GET serves cached market data and one wallet's account; POST builds unsigned
 * transactions for that wallet to sign. Upstream errors are logged server side and the browser only ever gets
 * one generic line.
 */
export const dynamic = "force-dynamic";

const bad = (m: string) => NextResponse.json({ error: m }, { status: 400 });
const fail = (where: string, e: unknown, msg = PHX_UNAVAILABLE) => {
  console.error("[phoenix]", where, e);
  return NextResponse.json({ error: msg }, { status: 502, headers: { "Cache-Control": "no-store" } });
};
const ok = (v: unknown, maxAge = 0) => NextResponse.json(v, { headers: { "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store" } });

export async function GET(req: NextRequest) {
  const rl = rateLimit(`phx:${clientIp(req)}`, 240, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const q = req.nextUrl.searchParams;
  const op = q.get("op");
  const symbol = q.get("symbol") ?? "";
  try {
    if (op === "markets") return ok({ markets: await phxMarkets() }, 2);
    if (op === "market") {
      if (!isSymbol(symbol)) return bad("bad symbol");
      const [book, fills] = await Promise.all([phxBook(symbol), phxFills(symbol).catch(() => [])]);
      return ok({ book, fills }, 1);
    }
    if (op === "candles") {
      const tf = (q.get("tf") ?? "1h") as PhxTf;
      if (!isSymbol(symbol) || !(tf in PHX_TFS)) return bad("bad params");
      return ok({ candles: await phxCandles(symbol, tf) }, 30);
    }
    if (op === "account") {
      const wallet = q.get("wallet") ?? "";
      if (!BASE58_KEY.test(wallet)) return bad("bad wallet");
      return ok({ account: await phxAccount(wallet) });
    }
    return bad("Unknown op");
  } catch (e) {
    return fail(`GET ${op}`, e);
  }
}

const usdcMicro = (v: unknown): bigint | null => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 10_000_000) return null;
  return BigInt(Math.round(n * 1e6));
};

export async function POST(req: NextRequest) {
  const rl = rateLimit(`phx-tx:${clientIp(req)}`, 40, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return bad("bad body"); }
  const wallet = String(b.wallet ?? "");
  if (!BASE58_KEY.test(wallet)) return bad("bad wallet");
  const op = String(b.op ?? "");
  try {
    if (op === "register") return ok(await buildRegister(wallet));
    if (op === "register-send") {
      const tx = String(b.transaction ?? "");
      if (!/^[A-Za-z0-9+/=]{100,4000}$/.test(tx)) return bad("bad transaction");
      const signature = await sendRegister(wallet, tx);
      forgetAccount(wallet);
      return ok({ signature });
    }
    if (op === "deposit" || op === "withdraw") {
      const micro = usdcMicro(b.amount);
      if (micro == null) return bad("bad amount");
      forgetAccount(wallet);
      if (op === "deposit") return ok(await buildDeposit(wallet, micro));
      const acct = await phxAccount(wallet);
      return ok(await buildWithdraw(wallet, micro, acct.positions.length));
    }
    if (op === "order") {
      const symbol = String(b.symbol ?? "");
      const side = b.side === "buy" ? "buy" : b.side === "sell" ? "sell" : null;
      const units = Number(b.baseUnits);
      const slip = Number(b.slippageBps ?? 100);
      if (!isSymbol(symbol) || !side) return bad("bad order");
      if (!Number.isFinite(units) || units <= 0) return bad("bad size");
      if (!Number.isInteger(slip) || slip < 1 || slip > 1_000) return bad("bad slippage");
      const [markets, acct] = await Promise.all([phxMarkets(), phxAccount(wallet)]);
      const m = markets.find((x) => x.symbol === symbol);
      if (!m || !m.active || m.mark == null) return bad("Market unavailable");
      const lots = Math.floor(units / m.lot + 1e-9);
      if (lots < 1) return bad("Below the minimum size");
      const worstPrice = side === "buy" ? m.mark * (1 + slip / 10_000) : m.mark * (1 - slip / 10_000);
      forgetAccount(wallet);
      return ok(await buildMarketOrder({ authority: wallet, symbol, side, baseUnits: (lots * m.lot).toFixed(10).replace(/0+$/, "").replace(/\.$/, ""), worstPrice, reduceOnly: b.reduceOnly === true, positionCount: acct.positions.length }));
    }
    if (op === "cancel-all") {
      const symbol = String(b.symbol ?? "");
      if (!isSymbol(symbol)) return bad("bad symbol");
      forgetAccount(wallet);
      return ok(await buildCancelAll(wallet, symbol));
    }
    if (op === "refresh") { forgetAccount(wallet); return ok({ ok: true }); }
    return bad("Unknown op");
  } catch (e) {
    return fail(`POST ${op}`, e, "Phoenix could not prepare this transaction right now. Try again in a moment.");
  }
}
