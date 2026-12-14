import { NextRequest, NextResponse } from "next/server";
import { getAsset } from "@/lib/plumb/asset";
import { clientIp, rateLimit, tooMany } from "@/lib/security";

export const dynamic = "force-dynamic";

/** One tokenized stock: size ladder, history, pool closes, other issuers and chains, and every receipt. */
export async function GET(req: NextRequest) {
  const rl = rateLimit("plumb-asset:" + clientIp(req), 60, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const symbol = (req.nextUrl.searchParams.get("symbol") ?? "").trim();
  if (!/^[A-Za-z0-9.]{1,44}$/.test(symbol)) return NextResponse.json({ error: "Unknown token." }, { status: 400 });
  try {
    const a = await getAsset(symbol);
    if (!a) return NextResponse.json({ error: "Plumb does not track that token yet." }, { status: 404 });
    return NextResponse.json(a, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.warn("[plumb] asset", e);
    return NextResponse.json({ error: "Plumb is unavailable right now. Try again in a minute." }, { status: 503 });
  }
}
