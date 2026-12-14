import "server-only";
import { createPhoenixClient, estimateOrderComputeUnitLimit, OrderFlags, Side, symbol as sym, type Authority, type PhoenixClient } from "@ellipsis-labs/rise";
import {
  address, appendTransactionMessageInstructions, compileTransaction, createSolanaRpc, createTransactionMessage, getBase64EncodedWireTransaction,
  pipe, setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash, AccountRole, type Instruction,
} from "@solana/kit";
import { PHX_API, PHX_RPC } from "./server";

/**
 * Write side of the Phoenix integration. Builds unsigned mainnet transactions with the Phoenix Rise SDK;
 * the browser signs them with the connected wallet (the trader authority and fee payer) and sends them.
 * Nothing here holds a key or signs.
 */
let client: { at: number; c: PhoenixClient; ready: Promise<unknown> } | null = null;
function phx(): { c: PhoenixClient; ready: Promise<unknown> } {
  if (!client || Date.now() - client.at > 30 * 60_000) {
    client?.c.dispose();
    const c = createPhoenixClient({ apiUrl: PHX_API, rpcUrl: PHX_RPC, ws: false, exchangeMetadata: { stream: false } });
    client = { at: Date.now(), c, ready: c.exchange.ready() };
    client.ready.catch(() => { client = null; });
  }
  return client;
}
async function ready() {
  const p = phx();
  const snap = (await p.ready) as { markets?: unknown[] };
  return Object.assign(p.c, { marketCount: snap?.markets?.length ?? 120 });
}

const auth = (a: string) => address(a) as Authority;

const COMPUTE_BUDGET = address("ComputeBudget111111111111111111111111111111");
const PRIORITY_MICROLAMPORTS = BigInt(process.env.PHOENIX_PRIORITY_MICROLAMPORTS || "20000");
function cuLimit(units: number): Instruction {
  const d = new Uint8Array(5); d[0] = 2; new DataView(d.buffer).setUint32(1, units, true);
  return { programAddress: COMPUTE_BUDGET, accounts: [], data: d };
}
function cuPrice(micro: bigint): Instruction {
  const d = new Uint8Array(9); d[0] = 3; new DataView(d.buffer).setBigUint64(1, micro, true);
  return { programAddress: COMPUTE_BUDGET, accounts: [], data: d };
}

export interface BuiltTx { transaction: string; lastValidBlockHeight: string }

/** one versioned transaction paid for by the trader authority, with a compute budget in front */
export async function compile(authority: string, ixs: Instruction[], units: number): Promise<BuiltTx> {
  const rpc = createSolanaRpc(PHX_RPC);
  const { value: bh } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (t) => setTransactionMessageFeePayer(address(authority), t),
    (t) => setTransactionMessageLifetimeUsingBlockhash(bh, t),
    (t) => appendTransactionMessageInstructions([cuLimit(units), cuPrice(PRIORITY_MICROLAMPORTS), ...ixs], t),
  );
  return { transaction: getBase64EncodedWireTransaction(compileTransaction(msg)), lastValidBlockHeight: bh.lastValidBlockHeight.toString() };
}

const asArray = (x: Instruction | readonly Instruction[] | { instructions: readonly Instruction[] }): Instruction[] =>
  Array.isArray(x) ? [...(x as Instruction[])] : "instructions" in (x as object) ? [...(x as { instructions: readonly Instruction[] }).instructions] : [x as Instruction];

/** a market (immediate or cancel) order with a worst acceptable price; reduce only for closes */
export async function buildMarketOrder(p: { authority: string; symbol: string; side: "buy" | "sell"; baseUnits: string; worstPrice: number; reduceOnly: boolean; positionCount: number }): Promise<BuiltTx> {
  const c = await ready();
  const market = c.exchange.market(p.symbol);
  if (!market) throw new Error("Unknown market");
  const orderPacket = await c.orderPackets.buildMarketOrderPacket({
    symbol: p.symbol,
    side: p.side === "buy" ? Side.Bid : Side.Ask,
    baseUnits: p.baseUnits,
    priceLimitUsd: p.worstPrice.toFixed(8),
    orderFlags: p.reduceOnly ? OrderFlags.ReduceOnly : OrderFlags.None,
  });
  const ix = await c.ixs.buildPlaceMarketOrder({ authority: auth(p.authority), symbol: sym(p.symbol), orderPacket, traderPdaIndex: 0, traderSubaccountIndex: 0 });
  const units = estimateOrderComputeUnitLimit({ activeMarketCount: c.marketCount, positionCount: p.positionCount + 1 });
  return compile(p.authority, asArray(ix as Instruction), units);
}

/** wallet USDC into the Phoenix trader account (amount in micro USDC) */
export async function buildDeposit(authority: string, micro: bigint): Promise<BuiltTx> {
  const c = await ready();
  const r = await c.ixs.buildDepositIxs({ authority: auth(authority), traderPdaIndex: 0, traderSubaccountIndex: 0, amount: micro });
  return compile(authority, asArray(r as unknown as { instructions: Instruction[] }), 250_000);
}

/** Phoenix collateral back to wallet USDC (amount in micro USDC) */
export async function buildWithdraw(authority: string, micro: bigint, positionCount: number): Promise<BuiltTx> {
  const c = await ready();
  const r = await c.ixs.buildWithdrawIxs({ authority: auth(authority), traderPdaIndex: 0, traderSubaccountIndex: 0, amount: micro });
  const units = estimateOrderComputeUnitLimit({ activeMarketCount: c.marketCount, positionCount, minimumComputeUnitLimit: 400_000 });
  return compile(authority, asArray(r as unknown as { instructions: Instruction[] }), units);
}

/** cancel every resting order this wallet has in one market */
export async function buildCancelAll(authority: string, symbol: string): Promise<BuiltTx> {
  const c = await ready();
  const ix = await c.ixs.buildCancelAll({ authority: auth(authority), symbol: sym(symbol), traderPdaIndex: 0, traderSubaccountIndex: 0 });
  return compile(authority, asArray(ix as Instruction), 300_000);
}

interface RegisterIxs {
  instructions: { programId: string; data: number[]; keys: { pubkey: string; isSigner: boolean; isWritable: boolean }[] }[];
  traderPda: string;
  includeRegisterTrader: boolean;
}

/**
 * Account activation without a referral code: Phoenix returns the register and onboarding instructions, the
 * wallet pays the rent and signs, then Phoenix adds its onboarder signature when the signed transaction is
 * handed to send-register-ixs.
 */
export async function buildRegister(authority: string): Promise<BuiltTx & { traderPda: string }> {
  const r = await fetch(PHX_API + "/v1/exchange/build-register-ixs", {
    method: "POST", headers: { "content-type": "application/json" }, cache: "no-store",
    body: JSON.stringify({ traderAuthority: authority, txFeePayer: authority }),
  });
  if (!r.ok) {
    console.error("[phoenix] build-register-ixs", r.status, (await r.text().catch(() => "")).slice(0, 300));
    throw new Error("register build failed");
  }
  const j = (await r.json()) as RegisterIxs;
  const role = (k: { isSigner: boolean; isWritable: boolean }) =>
    k.isSigner ? (k.isWritable ? AccountRole.WRITABLE_SIGNER : AccountRole.READONLY_SIGNER) : k.isWritable ? AccountRole.WRITABLE : AccountRole.READONLY;
  const ixs: Instruction[] = j.instructions.map((ix) => ({
    programAddress: address(ix.programId),
    accounts: ix.keys.map((k) => ({ address: address(k.pubkey), role: role(k) })),
    data: Uint8Array.from(ix.data),
  }));
  const built = await compile(authority, ixs, 300_000);
  return { ...built, traderPda: j.traderPda };
}

export async function sendRegister(authority: string, transaction: string): Promise<string> {
  const r = await fetch(PHX_API + "/v1/exchange/send-register-ixs", {
    method: "POST", headers: { "content-type": "application/json" }, cache: "no-store",
    body: JSON.stringify({ traderAuthority: authority, txFeePayer: authority, transaction }),
  });
  const text = await r.text();
  if (!r.ok) {
    console.error("[phoenix] send-register-ixs", r.status, text.slice(0, 400));
    throw new Error("register send failed");
  }
  const j = JSON.parse(text) as { signature?: string };
  if (!j.signature) throw new Error("register send failed");
  return j.signature;
}
