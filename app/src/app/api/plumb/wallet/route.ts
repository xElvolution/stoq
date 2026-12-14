import { NextRequest, NextResponse } from "next/server";
import { getWallet, validOwner } from "@/lib/plumb/wallet";
import { clientIp, rateLimit, tooMany } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** One wallet's xStocks and Ondo holdings with each token's live gap and its value at fair value. */
export async function GET(req: NextRequest) {
  const rl = rateLimit("plumb-wallet:" + clientIp(req), 30, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const owner = validOwner((req.nextUrl.searchParams.get("address") ?? "").trim());
  if (!owner) return NextResponse.json({ error: "That is not a Solana wallet address." }, { status: 400 });
  try {
    return NextResponse.json(await getWallet(owner), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn("[plumb] wallet", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Plumb could not read that wallet right now. Try again in a minute." }, { status: 503 });
  }
}
