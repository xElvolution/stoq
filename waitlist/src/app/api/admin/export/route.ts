import crypto from "node:crypto";
import { getDb, RANK_SQL } from "@/lib/db";
import { csvCell } from "@/lib/validate";
import { fail, ipHash, rateLimit } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorised(req: Request): boolean {
  const secret = process.env.WAITLIST_ADMIN_TOKEN?.trim();
  if (!secret || secret.length < 16) return false;
  const auth = req.headers.get("authorization") || "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7).trim() : (new URL(req.url).searchParams.get("token") || "");
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });

export async function GET(req: Request) {
  try {
    if (!rateLimit(`admin:${ipHash(req)}`, 20, 600)) return new Response("Too many requests", { status: 429 });
    if (!authorised(req)) return notFound();
    const rows = getDb().prepare(`
      SELECT s.*, r.code AS referred_by_code,
             ROW_NUMBER() OVER (ORDER BY ${RANK_SQL.replace(/\b(id|refs)\b/g, "s.$1")}, s.id) AS position
      FROM signups s LEFT JOIN signups r ON r.id = s.referred_by
      ORDER BY position`).all() as Record<string, unknown>[];
    const head = ["position", "number", "email", "x_handle", "wallet", "referral_code", "referred_by_code", "referral_counted", "friends_joined", "joined_at_utc"];
    const lines = [head.join(",")];
    for (const r of rows) {
      lines.push([r.position, r.id, r.email, r.x_handle, r.wallet, r.code, r.referred_by_code, r.ref_counted ? "yes" : "no", r.refs, new Date(Number(r.created_at)).toISOString()].map(csvCell).join(","));
    }
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(lines.join("\r\n") + "\r\n", {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="stoq-waitlist-${stamp}.csv"`,
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
      },
    });
  } catch (ex) {
    return fail("export", ex);
  }
}
