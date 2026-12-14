import "server-only";
import { PublicKey, VersionedTransaction } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { execFromQuote } from "./math";
import { findRow } from "./asset";
import { plumbState } from "./engine";
import { USDC, jupBuild, jupQuote, logUpstream, routeLabel, rpc } from "./sources";
import type { SwapSim } from "./types";

// A swap ticket that only simulates. It asks Jupiter for a real route, builds the real unsigned transaction for the
// wallet, and runs it through the Solana simulator with signature checks off. There is no code here that signs or
// sends anything: the transaction is never returned to the browser, so there is nothing a client could submit.

const SLIPPAGE_BPS = 50;
const MIN_USD = 10;
const MAX_USD = 100_000;
export const SWAP_LIMITS = { minUsd: MIN_USD, maxUsd: MAX_USD, slippageBps: SLIPPAGE_BPS };

type SimResult = {
  value: { err: unknown; logs: string[] | null; unitsConsumed?: number; accounts?: ({ data: [string, string] } | null)[] | null };
};

function reason(err: unknown, logs: string[] | null, input: string): { code: SwapSim["simulation"]["code"]; message: string } {
  const text = (logs ?? []).join("\n").toLowerCase();
  const e = JSON.stringify(err ?? "");
  if (e.includes("AccountNotFound") || e.includes("InsufficientFundsForFee") || text.includes("attempt to debit an account but found no record")) {
    return { code: "fees", message: "This wallet needs a little SOL to pay the network fee, or it has not been used on Solana yet." };
  }
  if (text.includes("insufficient funds") || text.includes("custom program error: 0x1\n") || text.endsWith("custom program error: 0x1")) {
    return { code: "balance", message: "This wallet does not hold enough " + input + " for that size." };
  }
  if (text.includes("slippage") || e.includes("6001")) {
    return { code: "slippage", message: "The price moved past " + SLIPPAGE_BPS / 100 + "% slippage while simulating. Refresh and try again." };
  }
  return { code: "failed", message: "The simulation did not pass. Try a smaller size or refresh the quote." };
}

const fmtQty = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n >= 100 ? 2 : 6 });

async function balanceOf(ata: string): Promise<bigint> {
  const r = await rpc<{ value: ({ data: [string, string] } | null)[] }>("getMultipleAccounts", [[ata], { encoding: "base64", dataSlice: { offset: 64, length: 8 } }]);
  const v = r.value[0];
  return v ? Buffer.from(v.data[0], "base64").readBigUInt64LE(0) : BigInt(0);
}

export async function simulateSwap(opts: { symbol: string; side: "buy" | "sell"; usd: number; wallet: string }): Promise<SwapSim | { error: string; status: number }> {
  const row = findRow(opts.symbol);
  if (!row || row.decimals == null) return { error: "Plumb does not track that token yet.", status: 404 };
  if (row.fair == null || row.priceUsdc == null) return { error: "This token has no fresh price yet, so a ticket would not mean anything. Try again in a minute.", status: 409 };
  if (!(opts.usd >= MIN_USD && opts.usd <= MAX_USD)) return { error: "Pick a size between $" + MIN_USD + " and $" + MAX_USD.toLocaleString("en-US") + ".", status: 400 };
  const dec = row.decimals;
  const owner = new PublicKey(opts.wallet);
  const prog = plumbState().mints[row.mint]?.flags.token2022 ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
  const buy = opts.side === "buy";
  const inMint = buy ? USDC : row.mint;
  const outMint = buy ? row.mint : USDC;
  const inAmount = buy
    ? String(Math.round(opts.usd * 1e6))
    : (BigInt(Math.round((opts.usd / row.priceUsdc) * 10 ** Math.min(dec, 9))) * BigInt(10) ** BigInt(Math.max(0, dec - 9))).toString();
  const inputName = buy ? "USDC" : row.symbol;

  const base: SwapSim = {
    at: Date.now(), symbol: row.symbol, side: opts.side, usd: opts.usd, wallet: opts.wallet,
    quote: null, build: null,
    simulation: { ran: false, ok: false, code: null, message: null, unitsConsumed: null, receive: null, receiveSymbol: buy ? row.symbol : "USDC" },
    sent: false, signed: false,
  };

  // 1. route
  let q;
  try { q = await jupQuote(inMint, outMint, inAmount); } catch (e) {
    logUpstream("swap quote", e);
    return { ...base, simulation: { ...base.simulation, code: "route", message: "Jupiter has no route for that size right now. Try a smaller size." } };
  }
  const x = execFromQuote(opts.side, q.inAmount, q.outAmount, dec, row.fair);
  if (!x) return { ...base, simulation: { ...base.simulation, code: "route", message: "Jupiter returned an empty route. Try again." } };
  const outDec = buy ? dec : 6;
  base.quote = {
    inAmount: Number(q.inAmount) / 10 ** (buy ? 6 : dec),
    inSymbol: inputName,
    outAmount: Number(q.outAmount) / 10 ** outDec,
    outSymbol: buy ? row.symbol : "USDC",
    minOut: q.otherAmountThreshold ? Number(q.otherAmountThreshold) / 10 ** outDec : null,
    avgPrice: x.avgPrice,
    gap: x.gap,
    impactPct: q.priceImpactPct != null && Number.isFinite(Number(q.priceImpactPct)) ? Number(q.priceImpactPct) : null,
    route: routeLabel(q),
    slippageBps: SLIPPAGE_BPS,
    fair: row.fair,
  };

  // 2. transaction
  let b;
  try { b = await jupBuild(q, opts.wallet); } catch (e) {
    logUpstream("swap build", e);
    return { ...base, simulation: { ...base.simulation, code: "build", message: "Jupiter could not build the transaction. Try again in a moment." } };
  }
  let tx: VersionedTransaction;
  try { tx = VersionedTransaction.deserialize(Buffer.from(b.swapTransaction, "base64")); } catch (e) {
    logUpstream("swap parse", e);
    return { ...base, simulation: { ...base.simulation, code: "build", message: "Jupiter could not build the transaction. Try again in a moment." } };
  }
  const msg = tx.message;
  base.build = {
    bytes: Buffer.from(b.swapTransaction, "base64").length,
    instructions: msg.compiledInstructions.length,
    accounts: msg.staticAccountKeys.length + (msg.addressTableLookups ?? []).reduce((t, l) => t + l.writableIndexes.length + l.readonlyIndexes.length, 0),
    priorityFeeLamports: b.prioritizationFeeLamports ?? null,
  };

  // 3. simulation, with the receiving token account read back so the result is a real amount
  const destAta = getAssociatedTokenAddressSync(new PublicKey(outMint), owner, true, buy ? prog : TOKEN_PROGRAM_ID).toBase58();
  const srcAta = getAssociatedTokenAddressSync(new PublicKey(inMint), owner, true, buy ? TOKEN_PROGRAM_ID : prog).toBase58();
  let before = BigInt(0);
  let held: bigint | null = null;
  try {
    [before, held] = await Promise.all([balanceOf(destAta), balanceOf(srcAta)]);
  } catch (e) { logUpstream("swap pre-balance", e); }
  let sim: SimResult;
  try {
    sim = await rpc<SimResult>("simulateTransaction", [b.swapTransaction, { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true, commitment: "processed", accounts: { encoding: "base64", addresses: [destAta] } }]);
  } catch (e) {
    logUpstream("swap simulate", e);
    return { ...base, simulation: { ...base.simulation, code: "rpc", message: "Solana did not answer the simulation. Try again in a moment." } };
  }
  const v = sim.value;
  if (v.err) {
    logUpstream("swap simulation rejected " + row.symbol, new Error(JSON.stringify(v.err) + " " + (v.logs ?? []).slice(-3).join(" | ")));
    const need = BigInt(q.inAmount);
    const inDec = buy ? 6 : dec;
    const short = held != null && held < need;
    const why = short
      ? { code: "balance" as const, message: "This wallet holds " + fmtQty(Number(held) / 10 ** inDec) + " " + inputName + " and that size needs " + fmtQty(Number(need) / 10 ** inDec) + "." }
      : reason(v.err, v.logs, inputName);
    return { ...base, simulation: { ...base.simulation, ran: true, ok: false, code: why.code, message: why.message, unitsConsumed: v.unitsConsumed ?? null } };
  }
  let receive: number | null = null;
  const acct = v.accounts?.[0];
  if (acct) {
    const raw = Buffer.from(acct.data[0], "base64");
    if (raw.length >= 72) receive = Number(raw.readBigUInt64LE(64) - before) / 10 ** outDec;
  }
  return { ...base, simulation: { ...base.simulation, ran: true, ok: true, code: null, message: null, unitsConsumed: v.unitsConsumed ?? null, receive } };
}
