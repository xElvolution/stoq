import { PublicKey } from "@solana/web3.js";
import { hashSignal } from "@worldcoin/idkit-core/hashing";
import { signRequest } from "@worldcoin/idkit-core/signing";
import { checkLinkTransaction } from "./link";
import { worldConfig, publicWorldConfig, type WorldConfig } from "./config";
import { storeClaim, storeDel, storeGet, storeSet, storeTake } from "./store";

const VERIFY_URL = "https://developer.world.org/api/v4/verify";
const CHALLENGE_TTL = 600;

export type WorldFail = { ok: false; status: number; code: "not_configured" | "bad_request" | "bad_challenge" | "bad_wallet_proof" | "failed" | "taken" | "unavailable" };
export type WorldOk = { ok: true; already: boolean };

interface WorldResponseItem { identifier?: string; nullifier?: string; signal_hash?: string }
interface WorldResult { protocol_version?: string; nonce?: string; action?: string; environment?: string; responses?: WorldResponseItem[] }

const key = (c: WorldConfig) => `world:${c.env}:${c.action}`;
export const isWallet = (w: unknown): w is string => { if (typeof w !== "string") return false; try { return new PublicKey(w).toBase58() === w; } catch { return false; } };

/** A nullifier is a 256 bit value sent as 0x hex. Stored as a decimal string so casing and padding can never make one human look like two. */
export function nullifierDecimal(hex: unknown): string | null {
  if (typeof hex !== "string" || !/^0x[0-9a-fA-F]{1,64}$/.test(hex)) return null;
  const n = BigInt(hex);
  return n > 0n ? n.toString(10) : null;
}

export interface VerifiedRecord { nullifier: string; at: number }

export async function worldStatus(wallet: string) {
  const c = worldConfig();
  if (!c) return { configured: false as const };
  const raw = await storeGet(`${key(c)}:w:${wallet}`);
  let rec: VerifiedRecord | null = null;
  if (raw) { try { rec = JSON.parse(raw) as VerifiedRecord; } catch { rec = null; } }
  return { configured: true as const, ...publicWorldConfig(c), verified: !!rec, verifiedAt: rec?.at ?? null };
}

/** Faucet and other gates call this. Not configured means the feature is off and nothing is gated. */
export async function walletGate(wallet: string): Promise<{ gated: false } | { gated: true; verified: boolean }> {
  const c = worldConfig();
  if (!c) return { gated: false };
  return { gated: true, verified: !!(await storeGet(`${key(c)}:w:${wallet}`)) };
}

/** A one time challenge: the RP signature IDKit needs, bound to one wallet and used once. */
export async function issueChallenge(wallet: string) {
  const c = worldConfig();
  if (!c) return null;
  const sig = signRequest({ signingKeyHex: c.signingKey, action: c.action });
  await storeSet(`world:nonce:${sig.nonce.toLowerCase()}`, wallet, CHALLENGE_TTL);
  return { ...publicWorldConfig(c), rpContext: { rp_id: c.rpId, nonce: sig.nonce, created_at: sig.createdAt, expires_at: sig.expiresAt, signature: sig.sig } };
}

/**
 * Check a proof the browser got from IDKit and link the human to the wallet.
 * 1. the challenge must be one we issued for this wallet, and is used up here
 * 2. the wallet signs the challenge, so only the wallet's owner can link it
 * 3. the proof must be bound to this wallet (signal) and to the expected environment
 * 4. World's Developer Portal checks the proof itself
 * 5. the nullifier is claimed once: a second wallet from the same human is refused
 */
export async function verifyAndLink(input: { wallet: unknown; signedTx: unknown; idkitResponse: unknown }): Promise<WorldOk | WorldFail> {
  const c = worldConfig();
  if (!c) return { ok: false, status: 503, code: "not_configured" };
  const { wallet, signedTx } = input;
  const res = input.idkitResponse as WorldResult | null;
  if (!isWallet(wallet) || typeof signedTx !== "string" || !res || typeof res !== "object" || typeof res.nonce !== "string" || !Array.isArray(res.responses) || !res.responses.length) {
    return { ok: false, status: 400, code: "bad_request" };
  }
  if (res.environment !== c.env || (res.action !== undefined && res.action !== c.action)) return { ok: false, status: 400, code: "failed" };

  const nonce = res.nonce.toLowerCase();
  const owner = await storeTake(`world:nonce:${nonce}`);
  if (owner !== wallet) return { ok: false, status: 400, code: "bad_challenge" };
  if (!checkLinkTransaction(signedTx, wallet, res.nonce) && !checkLinkTransaction(signedTx, wallet, nonce)) return { ok: false, status: 400, code: "bad_wallet_proof" };

  const signal = hashSignal(wallet).toLowerCase();
  if (!res.responses.every((r) => typeof r.signal_hash === "string" && r.signal_hash.toLowerCase() === signal)) return { ok: false, status: 400, code: "failed" };

  let verification: { success?: boolean; environment?: string; nullifier?: string; results?: { nullifier?: string; success?: boolean }[] } | null = null;
  try {
    const r = await fetch(`${VERIFY_URL}/${encodeURIComponent(c.rpId)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...res, environment: c.env }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      console.error("[world] verify rejected", r.status);
      return { ok: false, status: r.status >= 500 ? 502 : 400, code: r.status >= 500 ? "unavailable" : "failed" };
    }
    verification = await r.json();
  } catch (e) {
    console.error("[world] verify request failed", e instanceof Error ? e.message : e);
    return { ok: false, status: 502, code: "unavailable" };
  }
  if (!verification || verification.success !== true || verification.environment !== c.env) return { ok: false, status: 400, code: "failed" };

  const dec = nullifierDecimal(verification.nullifier ?? verification.results?.find((x) => x.success)?.nullifier ?? res.responses[0].nullifier);
  if (!dec) return { ok: false, status: 400, code: "failed" };

  const nKey = `${key(c)}:n:${dec}`;
  const wKey = `${key(c)}:w:${wallet}`;
  const claimed = await storeClaim(nKey, wallet);
  if (!claimed) {
    const holder = await storeGet(nKey);
    if (holder === wallet) {
      if (!(await storeGet(wKey))) await storeSet(wKey, JSON.stringify({ nullifier: dec, at: Date.now() } satisfies VerifiedRecord));
      return { ok: true, already: true };
    }
    return { ok: false, status: 409, code: "taken" };
  }
  // the wallet may already be linked to a different human of an older proof: keep one human per wallet too
  if (!(await storeClaim(wKey, JSON.stringify({ nullifier: dec, at: Date.now() } satisfies VerifiedRecord)))) {
    await storeDel(nKey);
    return { ok: false, status: 409, code: "taken" };
  }
  return { ok: true, already: false };
}
