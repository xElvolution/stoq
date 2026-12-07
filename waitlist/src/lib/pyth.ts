import "server-only";

/** Pyth price update accounts on Solana mainnet (receiver pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT, shard 0). The same feeds Stoq lists. */
export const FEEDS = [
  { sym: "NVDAx", name: "NVIDIA", feed: "4244d07890e4610f46bbde67de8f43a4bf8b569eebe904f136b469f148503b7f", acct: "6TPsjFigUaMFanRCsxQ4WbmG215xhRBXsb5y5Cn5L6eE" },
  { sym: "TSLAx", name: "Tesla", feed: "47a156470288850a440df3a6ce85a55917b813a19bb5b31128a33a986566a362", acct: "GpoWLTd6GoisYxYgHz7mTcZvgnfJu4SN7T6PxWjgUTFY" },
  { sym: "AAPLx", name: "Apple", feed: "978e6cc68a119ce066aa830017318563a9ed04ec3a0a6439010fc11296a58675", acct: "Gs4DVtiGSJ9LJvXaQFjYp6vhLNK2QsH4qWox2ck1kuMp" },
  { sym: "SPYx", name: "S&P 500", feed: "2817b78438c769357182c04346fddaad1178c82f4048828fe0997c3c64624e14", acct: "jf8MarLKgBte4f3NWufbNpGRCuBfJLhuZPuFigvSQR2" },
  { sym: "QQQx", name: "Nasdaq 100", feed: "178a6f73a5aede9d0d682e86b0047c9f333ed0efe5c6537ca937565219c4054d", acct: "BRZ4SSorCG3DQ1KLgTPu7TYmQWsxa8ghqz2BAfDzs6a3" },
  { sym: "MSFTx", name: "Microsoft", feed: "bb723a70af731ab56b9a650eb7e8ac22b7bc07ea77f8670bd1fa9a37bf6df3f5", acct: "9KiECPa4BdbLHM61iur7u7svmRKA2MUJ76RLGfsVihvC" },
  { sym: "GOOGLx", name: "Alphabet", feed: "b911b0329028cd0283e4259c33809d62942bd2716a58084e5f31d64c00b5424e", acct: "HeLrriTGigH3g9qgzZTpkWWkYe1yXKgE6nA7YdBjsvva" },
  { sym: "METAx", name: "Meta", feed: "bf3e5871be3f80ab7a4d1f1fd039145179fb58569e159aee1ccd472868ea5900", acct: "HmqkFx31Jk1STgqVfxYAz6pKtwgn9mXZdNZfWnu6sqWS" },
  { sym: "AMZNx", name: "Amazon", feed: "7148fbe6e493ff2580305c92a8d7f8628c9943b11b9b253aebc24863fec290e8", acct: "HVWLZ3JEY6nV1zKtAmdsNsUm99SrYs4b5MGVCJkeAZ66" },
  { sym: "SOL", name: "Solana", feed: "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d", acct: "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE" },
] as const;

export interface Quote { sym: string; name: string; price: number; publish: number }

const RPCS = () => [process.env.SOLANA_RPC_URL?.trim(), "https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"].filter(Boolean) as string[];

/** Decode a PriceUpdateV2 account: discriminator(8) write_authority(32) verification(1|2) feed_id(32) price(i64) conf(u64) expo(i32) publish_time(i64). */
function decode(b64: string, feed: string): { price: number; publish: number } | null {
  const d = Buffer.from(b64, "base64");
  if (d.length < 100) return null;
  let o = 40;
  o += d[o] === 0 ? 2 : 1;
  if (d.subarray(o, o + 32).toString("hex") !== feed) return null;
  o += 32;
  const price = Number(d.readBigInt64LE(o));
  const expo = d.readInt32LE(o + 16);
  const publish = Number(d.readBigInt64LE(o + 20));
  const v = price * 10 ** expo;
  return Number.isFinite(v) && v > 0 ? { price: v, publish } : null;
}

async function fromHermes(key: string): Promise<Quote[]> {
  const base = process.env.PYTH_HERMES_URL?.trim() || "https://pyth.dourolabs.app/hermes/v2/updates/price/latest";
  const q = FEEDS.map((f) => `ids[]=${f.feed}`).join("&");
  const r = await fetch(`${base}?${q}&parsed=true`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`hermes ${r.status}`);
  const j = (await r.json()) as { parsed?: { id: string; price: { price: string; expo: number; publish_time: number } }[] };
  const now = Date.now() / 1000;
  const out: Quote[] = [];
  for (const f of FEEDS) {
    const p = j.parsed?.find((x) => x.id.replace(/^0x/, "") === f.feed);
    if (!p) continue;
    const price = Number(p.price.price) * 10 ** p.price.expo;
    if (Number.isFinite(price) && price > 0 && now - p.price.publish_time < 86400) out.push({ sym: f.sym, name: f.name, price, publish: p.price.publish_time });
  }
  return out;
}

/** Hermes when a Pyth key is configured, otherwise the Pyth price accounts on Solana mainnet. Stale prints are dropped, never shown as live. */
export async function readQuotes(): Promise<Quote[]> {
  const key = process.env.PYTH_API_KEY?.trim();
  if (key) {
    try { const h = await fromHermes(key); if (h.length >= 3) return h; } catch (ex) { console.error("[waitlist] hermes read", String(ex)); }
  }
  for (const url of RPCS()) {
    try {
      const r = await fetch(url, {
        method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(5000),
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [FEEDS.map((f) => f.acct), { encoding: "base64" }] }),
      });
      if (!r.ok) throw new Error(`rpc ${r.status}`);
      const j = (await r.json()) as { result?: { value?: ({ data: [string, string] } | null)[] } };
      const vals = j.result?.value;
      if (!vals) throw new Error("rpc empty");
      const now = Date.now() / 1000;
      const out: Quote[] = [];
      vals.forEach((v, i) => {
        if (!v) return;
        const q = decode(v.data[0], FEEDS[i].feed);
        // Only show prints from the last day, so a stalled feed never looks live.
        if (q && now - q.publish < 86400) out.push({ sym: FEEDS[i].sym, name: FEEDS[i].name, ...q });
      });
      if (out.length) return out;
    } catch (ex) {
      console.error("[waitlist] pyth read", url.replace(/api-key=[^&]+/, "api-key=***"), String(ex));
    }
  }
  return [];
}
