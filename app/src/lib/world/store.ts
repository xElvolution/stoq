// Small key store for World ID state: the nullifier ledger, verified wallets and one time challenges.
// Uses a Redis REST endpoint (Upstash, or Vercel KV which speaks the same API) when KV_REST_API_URL and
// KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL / _TOKEN) are set, and a JSON file otherwise. The file is
// fine for one server; serverless instances do not share it, so use the Redis endpoint there.
import fs from "fs";
import os from "os";
import path from "path";

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";
const file = () => process.env.WORLD_STORE_FILE || path.join(os.tmpdir(), "stoq-world.json");

export const worldStoreKind = () => (URL_ && TOKEN ? "kv" : "file");

async function kv(cmd: (string | number)[]) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(cmd), cache: "no-store" });
  if (!r.ok) throw new Error(`kv ${r.status}`);
  return ((await r.json()) as { result: unknown }).result;
}

type Row = { v: string; exp?: number };
function readAll(): Record<string, Row> {
  let all: Record<string, Row> = {};
  try { all = JSON.parse(fs.readFileSync(file(), "utf8")); } catch { /* first use */ }
  const now = Date.now();
  for (const k of Object.keys(all)) if (all[k].exp && all[k].exp! <= now) delete all[k];
  return all;
}
const writeAll = (all: Record<string, Row>) => fs.writeFileSync(file(), JSON.stringify(all), { mode: 0o600 });

export async function storeGet(key: string): Promise<string | null> {
  if (worldStoreKind() === "kv") return ((await kv(["GET", key])) as string | null) ?? null;
  return readAll()[key]?.v ?? null;
}

/** write only if the key is free; true when this call took it (the check and the write are one step) */
export async function storeClaim(key: string, value: string, ttlSec?: number): Promise<boolean> {
  if (worldStoreKind() === "kv") {
    const cmd: (string | number)[] = ["SET", key, value, "NX"];
    if (ttlSec) cmd.push("EX", ttlSec);
    return (await kv(cmd)) === "OK";
  }
  const all = readAll();
  if (all[key]) return false;
  all[key] = { v: value, ...(ttlSec ? { exp: Date.now() + ttlSec * 1000 } : {}) };
  writeAll(all);
  return true;
}

export async function storeSet(key: string, value: string, ttlSec?: number): Promise<void> {
  if (worldStoreKind() === "kv") {
    const cmd: (string | number)[] = ["SET", key, value];
    if (ttlSec) cmd.push("EX", ttlSec);
    await kv(cmd);
    return;
  }
  const all = readAll();
  all[key] = { v: value, ...(ttlSec ? { exp: Date.now() + ttlSec * 1000 } : {}) };
  writeAll(all);
}

/** read and delete in one step, so a one time value can be used once */
export async function storeTake(key: string): Promise<string | null> {
  if (worldStoreKind() === "kv") return ((await kv(["GETDEL", key])) as string | null) ?? null;
  const all = readAll();
  const v = all[key]?.v ?? null;
  if (v !== null) { delete all[key]; writeAll(all); }
  return v;
}

export async function storeDel(key: string): Promise<void> {
  if (worldStoreKind() === "kv") { await kv(["DEL", key]); return; }
  const all = readAll();
  if (all[key]) { delete all[key]; writeAll(all); }
}
