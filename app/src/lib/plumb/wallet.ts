import "server-only";
import { PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { usSession } from "@/lib/hours";
import { buildRows, plumbState } from "./engine";
import { logUpstream, rpc, rpcWide } from "./sources";
import type { WalletHolding, WalletPayload } from "./types";

// Reads one wallet's xStocks and Ondo balances straight from Solana. Each token's associated account is derived
// from the owner and the mint, then all of them are fetched in a few getMultipleAccounts calls. That avoids the
// indexed owner scans that free RPC nodes refuse. Balances are read raw (u64 at byte 64 of a token account) and
// scaled by the mint decimals here, so the share multiplier is applied once, by Plumb, and never twice.

const TTL = 30_000;
const cache = new Map<string, { at: number; payload: WalletPayload }>();
const MAX_CACHE = 200;
const DUST_USD = 0.01;

export const validOwner = (s: string) => {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return null;
  try { return new PublicKey(s).toBase58(); } catch { return null; }
};

const inflight = new Map<string, Promise<WalletPayload>>();

export function getWallet(ownerStr: string): Promise<WalletPayload> {
  const hit = cache.get(ownerStr);
  if (hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.payload);
  let p = inflight.get(ownerStr);
  if (!p) {
    p = readWallet(ownerStr).finally(() => inflight.delete(ownerStr));
    inflight.set(ownerStr, p);
  }
  return p;
}

async function readWallet(ownerStr: string): Promise<WalletPayload> {
  const owner = new PublicKey(ownerStr);
  const s = plumbState();
  const rows = buildRows(s).filter((r) => r.decimals != null);
  const atas = rows.map((r) => {
    const prog = s.mints[r.mint]?.flags.token2022 ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
    return getAssociatedTokenAddressSync(new PublicKey(r.mint), owner, true, prog).toBase58();
  });
  const amounts: (bigint | null)[] = new Array(rows.length).fill(null);
  const cfg = { encoding: "base64", dataSlice: { offset: 64, length: 8 } };
  type Res = { value: ({ data: [string, string] } | null)[] };
  const take = (res: Res, at: number) => res.value.forEach((v, k) => {
    if (!v) return;
    const b = Buffer.from(v.data[0], "base64");
    if (b.length >= 8) amounts[at + k] = b.readBigUInt64LE(0);
  });
  for (let i = 0; i < atas.length; i += 100) {
    const part = atas.slice(i, i + 100);
    try {
      take(await rpcWide<Res>("getMultipleAccounts", [part, cfg]), i);
    } catch (e) {
      logUpstream("wallet wide read", e);
      // every node that takes wide reads said no: read the same accounts ten at a time. Any failure here fails the whole read, so a partial wallet is never shown as complete.
      for (let j = 0; j < part.length; j += 10) take(await rpc<Res>("getMultipleAccounts", [part.slice(j, j + 10), cfg]), i + j);
    }
  }

  const holdings: WalletHolding[] = [];
  let dust = 0;
  rows.forEach((r, i) => {
    const raw = amounts[i];
    if (raw == null || raw === BigInt(0)) return;
    const amount = Number(raw) / 10 ** (r.decimals as number);
    // under a cent at either price it is dust: counted, not listed
    if (Math.max(amount * (r.fair ?? 0), amount * (r.priceUsdc ?? 0)) < DUST_USD) { dust++; return; }
    const shares = amount * (r.multiplier ?? 1);
    const valueFair = r.fair != null ? amount * r.fair : null;
    const valueMarket = r.priceUsdc != null ? amount * r.priceUsdc : null;
    holdings.push({
      mint: r.mint, symbol: r.symbol, name: r.name, issuer: r.issuer, image: r.image, rwaName: r.rwaName,
      amount, multiplier: r.multiplier, shares, ref: r.ref, fair: r.fair, priceUsdc: r.priceUsdc, priceSource: r.priceSource,
      gap: r.gap, gapNaive: r.gapNaive, grade: r.grade, poolReserveUsd: r.pool?.reserveUsd ?? null,
      valueFair, valueMarket, diff: valueFair != null && valueMarket != null ? valueMarket - valueFair : null,
    });
  });
  holdings.sort((a, b) => (b.valueFair ?? b.valueMarket ?? 0) - (a.valueFair ?? a.valueMarket ?? 0));
  const sum = (f: (h: WalletHolding) => number | null) => holdings.reduce((t, h) => t + (f(h) ?? 0), 0);
  const both = holdings.filter((h) => h.valueFair != null && h.valueMarket != null);
  const payload: WalletPayload = {
    at: Date.now(),
    owner: ownerStr,
    session: usSession(),
    scanned: rows.length,
    dust,
    holdings,
    totals: {
      valueFair: sum((h) => h.valueFair),
      valueMarket: sum((h) => h.valueMarket),
      diff: both.reduce((t, h) => t + (h.diff ?? 0), 0),
      priced: both.length,
      unpriced: holdings.length - both.length,
    },
  };
  cache.set(ownerStr, { at: payload.at, payload });
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value as string);
  return payload;
}
