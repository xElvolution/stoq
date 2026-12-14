import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Keypair } from "@solana/web3.js";
import { hashSignal } from "@worldcoin/idkit-core/hashing";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkLinkTransaction, linkTransaction } from "../src/lib/world/link";
import { issueChallenge, nullifierDecimal, verifyAndLink, walletGate, worldStatus } from "../src/lib/world/server";

const realFetch = globalThis.fetch;
let file = "";
let calls: { url: string; body: any }[] = [];
let portal: (body: any) => { status: number; json: any } = () => ({ status: 200, json: { success: true, environment: "production", nullifier: "0x1" } });

function setEnv(on: boolean) {
  if (on) {
    process.env.WORLD_APP_ID = "app_test";
    process.env.WORLD_RP_ID = "rp_test";
    process.env.WORLD_RP_SIGNING_KEY = "11".repeat(32);
    process.env.WORLD_ACTION = "stoq-verified-human";
    process.env.WORLD_ENV = "production";
  } else {
    for (const k of ["WORLD_APP_ID", "WORLD_RP_ID", "WORLD_RP_SIGNING_KEY", "WORLD_ACTION", "WORLD_ENV"]) delete process.env[k];
  }
}

beforeEach(() => {
  file = path.join(os.tmpdir(), `stoq-world-test-${crypto.randomUUID()}.json`);
  process.env.WORLD_STORE_FILE = file;
  setEnv(true);
  calls = [];
  portal = () => ({ status: 200, json: { success: true, environment: "production", nullifier: "0x1" } });
  globalThis.fetch = (async (url: any, init: any) => {
    const body = JSON.parse(init.body);
    calls.push({ url: String(url), body });
    const r = portal(body);
    return new Response(JSON.stringify(r.json), { status: r.status });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  try { fs.unlinkSync(file); } catch { /* none */ }
  setEnv(false);
  delete process.env.WORLD_STORE_FILE;
});

/** what IDKit hands back, for a wallet and challenge nonce */
const proof = (wallet: string, nonce: string, over: Record<string, unknown> = {}, item: Record<string, unknown> = {}) => ({
  protocol_version: "4.0", nonce, action: "stoq-verified-human", environment: "production",
  responses: [{ identifier: "proof_of_human", signal_hash: hashSignal(wallet), proof: ["0x1"], nullifier: "0x1", issuer_schema_id: 1, expires_at_min: 1, ...item }],
  ...over,
});

async function begin(kp: Keypair) {
  const c = await issueChallenge(kp.publicKey.toBase58());
  const tx = linkTransaction(kp.publicKey, c!.rpContext.nonce);
  tx.sign(kp);
  return { nonce: c!.rpContext.nonce, signedTx: tx.serialize().toString("base64") };
}

describe("nullifier", () => {
  test("hex in any casing or padding is one decimal value", () => {
    expect(nullifierDecimal("0x0A")).toBe("10");
    expect(nullifierDecimal("0xa")).toBe("10");
    expect(nullifierDecimal("0x000a")).toBe("10");
    expect(nullifierDecimal("0xzz")).toBeNull();
    expect(nullifierDecimal("10")).toBeNull();
    expect(nullifierDecimal("0x0")).toBeNull();
    expect(nullifierDecimal("0x" + "f".repeat(64))).toBe(((1n << 256n) - 1n).toString(10));
  });
});

describe("wallet link transaction", () => {
  test("only the named wallet's signature on the named challenge passes", () => {
    const a = Keypair.generate(), b = Keypair.generate();
    const tx = linkTransaction(a.publicKey, "abc");
    tx.sign(a);
    const ok = tx.serialize().toString("base64");
    expect(checkLinkTransaction(ok, a.publicKey.toBase58(), "abc")).toBe(true);
    expect(checkLinkTransaction(ok, a.publicKey.toBase58(), "abd")).toBe(false);
    expect(checkLinkTransaction(ok, b.publicKey.toBase58(), "abc")).toBe(false);
    const unsigned = linkTransaction(a.publicKey, "abc").serialize({ requireAllSignatures: false }).toString("base64");
    expect(checkLinkTransaction(unsigned, a.publicKey.toBase58(), "abc")).toBe(false);
    const forged = linkTransaction(a.publicKey, "abc");
    forged.signatures = [{ publicKey: a.publicKey, signature: Buffer.alloc(64, 7) }];
    expect(checkLinkTransaction(forged.serialize({ verifySignatures: false }).toString("base64"), a.publicKey.toBase58(), "abc")).toBe(false);
    expect(checkLinkTransaction("not base64 at all", a.publicKey.toBase58(), "abc")).toBe(false);
  });
});

describe("verify and link", () => {
  test("not configured: nothing is gated and nothing verifies", async () => {
    setEnv(false);
    const w = Keypair.generate().publicKey.toBase58();
    expect(await walletGate(w)).toEqual({ gated: false });
    expect((await worldStatus(w)).configured).toBe(false);
    expect(await issueChallenge(w)).toBeNull();
    const r = await verifyAndLink({ wallet: w, signedTx: "x", idkitResponse: proof(w, "n") });
    expect(r).toEqual({ ok: false, status: 503, code: "not_configured" });
  });

  test("a valid proof links the human to the wallet and the faucet gate opens", async () => {
    const kp = Keypair.generate(), w = kp.publicKey.toBase58();
    expect(await walletGate(w)).toEqual({ gated: true, verified: false });
    const { nonce, signedTx } = await begin(kp);
    const r = await verifyAndLink({ wallet: w, signedTx, idkitResponse: proof(w, nonce) });
    expect(r).toEqual({ ok: true, already: false });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://developer.world.org/api/v4/verify/rp_test");
    expect(calls[0].body.environment).toBe("production");
    expect(await walletGate(w)).toEqual({ gated: true, verified: true });
    const st = await worldStatus(w);
    expect(st.configured && st.verified).toBe(true);
  });

  test("one human cannot verify a second wallet", async () => {
    const a = Keypair.generate(), b = Keypair.generate();
    const one = await begin(a);
    expect((await verifyAndLink({ wallet: a.publicKey.toBase58(), signedTx: one.signedTx, idkitResponse: proof(a.publicKey.toBase58(), one.nonce) })).ok).toBe(true);
    const two = await begin(b);
    const r = await verifyAndLink({ wallet: b.publicKey.toBase58(), signedTx: two.signedTx, idkitResponse: proof(b.publicKey.toBase58(), two.nonce, {}, { nullifier: "0x01" }) });
    expect(r).toEqual({ ok: false, status: 409, code: "taken" });
    expect(await walletGate(b.publicKey.toBase58())).toEqual({ gated: true, verified: false });
  });

  test("the same human verifying the same wallet again is fine", async () => {
    const kp = Keypair.generate(), w = kp.publicKey.toBase58();
    const one = await begin(kp);
    await verifyAndLink({ wallet: w, signedTx: one.signedTx, idkitResponse: proof(w, one.nonce) });
    const two = await begin(kp);
    expect(await verifyAndLink({ wallet: w, signedTx: two.signedTx, idkitResponse: proof(w, two.nonce) })).toEqual({ ok: true, already: true });
  });

  test("a different human cannot take over an already verified wallet", async () => {
    const kp = Keypair.generate(), w = kp.publicKey.toBase58();
    const one = await begin(kp);
    await verifyAndLink({ wallet: w, signedTx: one.signedTx, idkitResponse: proof(w, one.nonce) });
    const two = await begin(kp);
    portal = () => ({ status: 200, json: { success: true, environment: "production", nullifier: "0x2" } });
    expect(await verifyAndLink({ wallet: w, signedTx: two.signedTx, idkitResponse: proof(w, two.nonce, {}, { nullifier: "0x2" }) })).toEqual({ ok: false, status: 409, code: "taken" });
    // and the second human's nullifier was released, so they can still use another wallet
    const other = Keypair.generate();
    const three = await begin(other);
    expect((await verifyAndLink({ wallet: other.publicKey.toBase58(), signedTx: three.signedTx, idkitResponse: proof(other.publicKey.toBase58(), three.nonce, {}, { nullifier: "0x2" }) })).ok).toBe(true);
  });

  test("a challenge works once and only for its wallet", async () => {
    const kp = Keypair.generate(), w = kp.publicKey.toBase58();
    const { nonce, signedTx } = await begin(kp);
    expect((await verifyAndLink({ wallet: w, signedTx, idkitResponse: proof(w, nonce) })).ok).toBe(true);
    const again = await verifyAndLink({ wallet: w, signedTx, idkitResponse: proof(w, nonce) });
    expect(again).toEqual({ ok: false, status: 400, code: "bad_challenge" });
    const thief = Keypair.generate();
    const c = await issueChallenge(w);
    const tx = linkTransaction(thief.publicKey, c!.rpContext.nonce);
    tx.sign(thief);
    const stolen = await verifyAndLink({ wallet: thief.publicKey.toBase58(), signedTx: tx.serialize().toString("base64"), idkitResponse: proof(thief.publicKey.toBase58(), c!.rpContext.nonce) });
    expect(stolen.ok).toBe(false);
  });

  test("a made up challenge is refused", async () => {
    const kp = Keypair.generate(), w = kp.publicKey.toBase58();
    const tx = linkTransaction(kp.publicKey, "0xdeadbeef");
    tx.sign(kp);
    const r = await verifyAndLink({ wallet: w, signedTx: tx.serialize().toString("base64"), idkitResponse: proof(w, "0xdeadbeef") });
    expect(r).toEqual({ ok: false, status: 400, code: "bad_challenge" });
    expect(calls).toHaveLength(0);
  });

  test("the proof must be bound to this wallet and to the expected environment", async () => {
    const kp = Keypair.generate(), w = kp.publicKey.toBase58();
    let b = await begin(kp);
    const other = Keypair.generate().publicKey.toBase58();
    expect((await verifyAndLink({ wallet: w, signedTx: b.signedTx, idkitResponse: proof(w, b.nonce, {}, { signal_hash: hashSignal(other) }) })).ok).toBe(false);
    b = await begin(kp);
    expect((await verifyAndLink({ wallet: w, signedTx: b.signedTx, idkitResponse: proof(w, b.nonce, { environment: "staging" }) })).ok).toBe(false);
    b = await begin(kp);
    expect((await verifyAndLink({ wallet: w, signedTx: b.signedTx, idkitResponse: proof(w, b.nonce, { action: "other-action" }) })).ok).toBe(false);
    expect(calls).toHaveLength(0);
    expect(await walletGate(w)).toEqual({ gated: true, verified: false });
  });

  test("a proof World rejects stores nothing", async () => {
    const kp = Keypair.generate(), w = kp.publicKey.toBase58();
    portal = () => ({ status: 400, json: { code: "invalid_proof" } });
    let b = await begin(kp);
    expect(await verifyAndLink({ wallet: w, signedTx: b.signedTx, idkitResponse: proof(w, b.nonce) })).toEqual({ ok: false, status: 400, code: "failed" });
    portal = () => ({ status: 200, json: { success: false, environment: "production" } });
    b = await begin(kp);
    expect((await verifyAndLink({ wallet: w, signedTx: b.signedTx, idkitResponse: proof(w, b.nonce) })).ok).toBe(false);
    portal = () => ({ status: 200, json: { success: true, environment: "staging", nullifier: "0x1" } });
    b = await begin(kp);
    expect((await verifyAndLink({ wallet: w, signedTx: b.signedTx, idkitResponse: proof(w, b.nonce) })).ok).toBe(false);
    portal = () => ({ status: 503, json: {} });
    b = await begin(kp);
    expect(await verifyAndLink({ wallet: w, signedTx: b.signedTx, idkitResponse: proof(w, b.nonce) })).toEqual({ ok: false, status: 502, code: "unavailable" });
    expect(await walletGate(w)).toEqual({ gated: true, verified: false });
  });
});
