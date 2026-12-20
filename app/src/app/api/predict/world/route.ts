import { NextResponse } from "next/server";
import { worldMarkets } from "@/lib/predict/world";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const markets = await worldMarkets();
    return NextResponse.json({ at: Date.now(), markets }, { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=120" } });
  } catch (e) {
    return NextResponse.json({ at: Date.now(), markets: [], error: String(e).slice(0, 200) });
  }
}
