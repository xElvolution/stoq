import { readQuotes, type Quote } from "@/lib/pyth";
import { json } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cache: { at: number; items: Quote[] } | null = null;
let inflight: Promise<Quote[]> | null = null;

export async function GET() {
  const fresh = cache && Date.now() - cache.at < 15000;
  if (!fresh) {
    inflight ??= readQuotes().finally(() => { inflight = null; });
    const items = await inflight;
    if (items.length) cache = { at: Date.now(), items };
    else if (cache && Date.now() - cache.at > 10 * 60_000) cache = null;
  }
  return json({ ok: true, items: cache?.items ?? [], at: cache?.at ?? null });
}
