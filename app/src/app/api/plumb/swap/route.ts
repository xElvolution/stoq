import { NextRequest, NextResponse } from "next/server";
import { validOwner } from "@/lib/plumb/wallet";
import { simulateSwap } from "@/lib/plumb/swap";
import { clientIp, rateLimit, tooMany } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/** Quote, build and simulate a swap for a wallet. Nothing is signed and nothing is sent. */
export async function POST(req: NextRequest) {
  const rl = rateLimit("plumb-swap:" + clientIp(req), 12, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const b = (await req.json().catch(() => null)) as { symbol?: unknown; side?: unknown; usd?: unknown; wallet?: unknown } | null;
  const symbol = typeof b?.symbol === "string" ? b.symbol.trim() : "";
  const wallet = typeof b?.wallet === "string" ? validOwner(b.wallet.trim()) : null;
  const usd = Number(b?.usd);
  if (!/^[A-Za-z0-9.]{1,44}$/.test(symbol) || (b?.side !== "buy" && b?.side !== "sell") || !Number.isFinite(usd)) return NextResponse.json({ error: "Check the token, side and size." }, { status: 400 });
  if (!wallet) return NextResponse.json({ error: "That is not a Solana wallet address." }, { status: 400 });
  try {
    const r = await simulateSwap({ symbol, side: b.side, usd, wallet });
    if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
    return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn("[plumb] swap", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Plumb could not run that simulation right now. Try again in a minute." }, { status: 503 });
  }
}
