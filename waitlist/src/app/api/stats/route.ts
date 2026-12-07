import { countAll, getDb } from "@/lib/db";
import { cleanCode } from "@/lib/validate";
import { fail, json } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cache: { at: number; total: number } | null = null;

export async function GET(req: Request) {
  try {
    if (!cache || Date.now() - cache.at > 3000) cache = { at: Date.now(), total: countAll() };
    const ref = cleanCode(new URL(req.url).searchParams.get("ref"));
    const refValid = ref ? Boolean(getDb().prepare("SELECT 1 FROM signups WHERE code = ?").get(ref)) : undefined;
    return json({ ok: true, total: cache.total, refValid });
  } catch (ex) {
    return fail("stats", ex);
  }
}
