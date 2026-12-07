import { getDb, statusFor, type Row } from "@/lib/db";
import { COOKIE, cookieHeader, fail, ipHash, json, rateLimit, readCookie, sha256, siteUrl } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const t = readCookie(req, COOKIE);
    if (!t) return json({ ok: false });
    if (!rateLimit(`me:${ipHash(req)}`, 120, 60)) return json({ ok: false, error: "Too many requests. Please wait a moment." }, { status: 429 });
    const row = getDb().prepare("SELECT * FROM signups WHERE token_hash = ?").get(sha256(t)) as Row | undefined;
    if (!row) return json({ ok: false }, { cookie: cookieHeader(null) });
    return json({ ok: true, status: statusFor(row), link: `${siteUrl(req)}/?ref=${row.code}` });
  } catch (ex) {
    return fail("me", ex);
  }
}

/** "Not you?": forget this browser's place. The signup itself stays on the list. */
export async function DELETE() {
  return json({ ok: true }, { cookie: cookieHeader(null) });
}
