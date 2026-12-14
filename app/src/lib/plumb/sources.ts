import "server-only";
// Upstream reads for Plumb. Every call goes through a paced lane so free tiers are respected,
// and every failure is logged here and never shown raw to a user.

const CG_KEY = process.env.COINGECKO_API_KEY?.trim() || "";
const CG_DEMO_KEY = process.env.COINGECKO_DEMO_API_KEY?.trim() || "";

export const CG_MODE: "pro" | "keyed" | "public" = CG_KEY ? "pro" : CG_DEMO_KEY ? "keyed" : "public";
const CG_BASE = CG_KEY ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const CG_HEADERS: Record<string, string> = CG_KEY ? { "x-cg-pro-api-key": CG_KEY } : CG_DEMO_KEY ? { "x-cg-demo-api-key": CG_DEMO_KEY } : {};
// Without a paid key the onchain endpoints are served by GeckoTerminal, Coingecko's onchain API, under the same paths.
export const ONCHAIN_MODE: "pro" | "public" = CG_KEY ? "pro" : "public";
const ONCHAIN_BASE = CG_KEY ? "https://pro-api.coingecko.com/api/v3/onchain" : "https://api.geckoterminal.com/api/v2";

class Lane {
  private chain: Promise<unknown> = Promise.resolve();
  private last = 0;
  private pausedUntil = 0;
  constructor(private gapMs: number) {}
  run<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.chain.then(async () => {
      const wait = Math.max(this.last + this.gapMs, this.pausedUntil) - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.last = Date.now();
      return fn();
    });
    this.chain = p.catch(() => undefined);
    return p;
  }
  pause(ms: number) { this.pausedUntil = Math.max(this.pausedUntil, Date.now() + ms); }
}

const lanes = {
  cg: new Lane(CG_KEY ? 250 : 4_500),
  onchain: new Lane(CG_KEY ? 250 : 3_200),
  rpc: new Lane(220),
  jup: new Lane(1_100),
};

export class UpstreamError extends Error {}

async function getJson(lane: Lane, url: string, headers: Record<string, string> = {}, timeout = 20_000): Promise<unknown> {
  return lane.run(async () => {
    const r = await fetch(url, { headers: { accept: "application/json", ...headers }, cache: "no-store", signal: AbortSignal.timeout(timeout) });
    if (r.status === 429) { lane.pause(65_000); throw new UpstreamError(`429 ${new URL(url).pathname}`); }
    if (!r.ok) throw new UpstreamError(`${r.status} ${new URL(url).pathname}`);
    return r.json();
  });
}

/** Coingecko REST, path starting with a slash, for example /rwas/list. */
export const cg = (path: string) => getJson(lanes.cg, CG_BASE + path, CG_HEADERS);
/** Coingecko onchain, path after /onchain, for example /networks/solana/tokens/multi/... */
export const onchain = (path: string) => getJson(lanes.onchain, ONCHAIN_BASE + path, CG_KEY ? CG_HEADERS : { accept: "application/json;version=20230302" });

/** Public label of an endpoint for receipts. Never contains a key. */
export const cgLabel = (path: string) => `${CG_MODE === "pro" ? "pro-api" : "api"}.coingecko.com/api/v3${path}`;
export const onchainLabel = (path: string) => (CG_KEY ? `pro-api.coingecko.com/api/v3/onchain${path}` : `api.geckoterminal.com/api/v2${path}`);

const RPCS = [process.env.SOLANA_RPC, "https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"].filter((v, i, a): v is string => !!v && a.indexOf(v) === i);
export const RPC_LABEL = "Solana mainnet RPC getMultipleAccounts";

export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  let last: unknown;
  for (const url of RPCS) {
    try {
      const j = (await lanes.rpc.run(async () => {
        const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), cache: "no-store", signal: AbortSignal.timeout(12_000) });
        if (!r.ok) throw new UpstreamError(`rpc ${r.status}`);
        return r.json();
      })) as { result?: T; error?: { message?: string } };
      if (j.error) throw new UpstreamError(j.error.message ?? "rpc error");
      return j.result as T;
    } catch (e) { last = e; }
  }
  throw last;
}

/** Same call as rpc(), but only on nodes that accept wide reads (a configured SOLANA_RPC, then mainnet-beta). Public nodes that cap a read at 10 accounts are skipped. */
export async function rpcWide<T>(method: string, params: unknown[]): Promise<T> {
  const urls = [process.env.SOLANA_RPC, "https://api.mainnet-beta.solana.com"].filter((v, i, a): v is string => !!v && a.indexOf(v) === i);
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const url of urls) {
      try {
        const j = (await lanes.rpc.run(async () => {
          const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), cache: "no-store", signal: AbortSignal.timeout(12_000) });
          if (!r.ok) throw new UpstreamError("rpc " + r.status);
          return r.json();
        })) as { result?: T; error?: { message?: string } };
        if (j.error) throw new UpstreamError(j.error.message ?? "rpc error");
        return j.result as T;
      } catch (e) { last = e; }
    }
    await new Promise((r) => setTimeout(r, 1_200));
  }
  throw last;
}

export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export type JupQuote = { inAmount: string; outAmount: string; otherAmountThreshold?: string; slippageBps?: number; priceImpactPct?: string; routePlan?: { swapInfo?: { label?: string } }[] };

export async function jupQuote(inputMint: string, outputMint: string, amount: string): Promise<JupQuote> {
  const q = new URLSearchParams({ inputMint, outputMint, amount, slippageBps: "50", swapMode: "ExactIn" });
  const j = (await getJson(lanes.jup, `https://lite-api.jup.ag/swap/v1/quote?${q}`, {}, 12_000)) as JupQuote & { error?: string };
  if (j.error || !j.outAmount) throw new UpstreamError("jupiter no route");
  return j;
}

/** Builds the unsigned swap transaction for a quote. Nothing is signed or sent here. */
export async function jupBuild(quote: JupQuote, userPublicKey: string): Promise<{ swapTransaction: string; lastValidBlockHeight?: number; prioritizationFeeLamports?: number }> {
  const j = (await lanes.jup.run(async () => {
    const r = await fetch("https://lite-api.jup.ag/swap/v1/swap", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ quoteResponse: quote, userPublicKey, wrapAndUnwrapSol: false, dynamicComputeUnitLimit: true }), cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (r.status === 429) { lanes.jup.pause(65_000); throw new UpstreamError("429 /swap/v1/swap"); }
    if (!r.ok) throw new UpstreamError(r.status + " /swap/v1/swap");
    return r.json();
  })) as { swapTransaction?: string; lastValidBlockHeight?: number; prioritizationFeeLamports?: number };
  if (!j.swapTransaction) throw new UpstreamError("jupiter swap build empty");
  return { swapTransaction: j.swapTransaction, lastValidBlockHeight: j.lastValidBlockHeight, prioritizationFeeLamports: j.prioritizationFeeLamports };
}

export const routeLabel = (q: JupQuote) => [...new Set((q.routePlan ?? []).map((r) => r.swapInfo?.label).filter(Boolean))].join(" + ") || "Jupiter";

export function logUpstream(where: string, e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  console.warn(`[plumb] ${where}: ${msg.slice(0, 200)}`);
}
