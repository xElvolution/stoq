import { NextRequest, NextResponse } from "next/server";
import { getBoard } from "@/lib/plumb/engine";
import { clientIp, rateLimit, tooMany } from "@/lib/security";

export const dynamic = "force-dynamic";

/** Plumb board: every Solana tokenized stock with a live reference, its gap to fair value and the risk grade. */
export async function GET(req: NextRequest) {
  const rl = rateLimit(`plumb:${clientIp(req)}`, 90, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  try {
    return NextResponse.json(getBoard(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn("[plumb] board", e);
    return NextResponse.json({ error: "Plumb is unavailable right now. Try again in a minute." }, { status: 503 });
  }
}
