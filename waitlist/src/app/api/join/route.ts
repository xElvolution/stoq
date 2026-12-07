import { getDb, statusFor, type Row } from "@/lib/db";
import { cleanCode, cleanEmail, cleanWallet, cleanX } from "@/lib/validate";
import { COOKIE, cookieHeader, fail, ipHash, json, newCode, newToken, rateLimit, readCookie, sameOrigin, sha256, siteUrl } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MESSAGES = {
  email: "Enter a valid email address.",
  email_disposable: "Please use an email you keep. Temporary inboxes can't hold a place.",
  x: "That X handle doesn't look right. Use letters, numbers or _, up to 15 characters.",
  wallet: "That isn't a Solana wallet address. Paste the public address, never a seed phrase.",
  wallet_taken: "That wallet is already on the list.",
  slow: "Too many tries from your network. Please wait a few minutes.",
  bad: "We couldn't read that. Refresh the page and try again.",
  exists: "This email is already on the list. Open the page in the browser you joined from to see your place.",
} as const;

const err = (code: keyof typeof MESSAGES, status = 400, field?: string) => json({ ok: false, code, field, error: MESSAGES[code] }, { status });

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return err("bad", 403);
    const len = Number(req.headers.get("content-length") || 0);
    if (len > 4096) return err("bad", 413);
    let body: Record<string, unknown>;
    try { body = (await req.json()) as Record<string, unknown>; } catch { return err("bad"); }
    if (!body || typeof body !== "object") return err("bad");

    const ip = ipHash(req);
    if (!rateLimit(`join10m:${ip}`, 6, 600) || !rateLimit(`joinday:${ip}`, 25, 86400) || !rateLimit("joinall:*", 300, 60)) return err("slow", 429);

    // Bots fill the hidden field or post faster than a person can type.
    if (typeof body.company === "string" && body.company.trim()) return err("bad");
    if (typeof body.t === "number" && body.t < 1200) return err("bad");

    const e = cleanEmail(body.email);
    if ("error" in e) return err(e.error, 400, "email");
    const x = cleanX(body.x);
    if ("error" in x) return err(x.error, 400, "x");
    const w = cleanWallet(body.wallet);
    if ("error" in w) return err(w.error, 400, "wallet");
    const refCode = cleanCode(body.ref);

    const d = getDb();
    const existing = d.prepare("SELECT * FROM signups WHERE email_norm = ?").get(e.norm) as Row | undefined;
    if (existing) {
      // Only the browser that joined holds the token, so nobody can read another person's place by typing their email.
      const t = readCookie(req, COOKIE);
      const own = t ? (d.prepare("SELECT id FROM signups WHERE token_hash = ?").get(sha256(t)) as { id: number } | undefined) : undefined;
      if (own && own.id === existing.id) return json({ ok: true, again: true, status: statusFor(existing), link: `${siteUrl(req)}/?ref=${existing.code}` });
      return err("exists", 409, "email");
    }
    if (w.wallet && d.prepare("SELECT 1 FROM signups WHERE wallet = ?").get(w.wallet)) return err("wallet_taken", 409, "wallet");

    const token = newToken();
    let row: Row | undefined;
    d.exec("BEGIN IMMEDIATE");
    try {
      const referrer = refCode ? (d.prepare("SELECT id, ip_hash FROM signups WHERE code = ?").get(refCode) as { id: number; ip_hash: string | null } | undefined) : undefined;
      // A referral counts when it comes from a different network than the person who shared it.
      const counted = referrer && referrer.ip_hash !== ip ? 1 : 0;
      let code = newCode();
      for (let i = 0; i < 5 && d.prepare("SELECT 1 FROM signups WHERE code = ?").get(code); i++) code = newCode();
      const r = d.prepare(`INSERT INTO signups (email, email_norm, x_handle, wallet, code, token_hash, referred_by, ref_counted, ip_hash, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(e.email, e.norm, x.x, w.wallet, code, sha256(token), referrer?.id ?? null, counted, ip, Date.now());
      if (referrer && counted) d.prepare("UPDATE signups SET refs = refs + 1 WHERE id = ?").run(referrer.id);
      d.exec("COMMIT");
      row = d.prepare("SELECT * FROM signups WHERE id = ?").get(Number(r.lastInsertRowid)) as unknown as Row;
    } catch (ex) {
      d.exec("ROLLBACK");
      if (String(ex).includes("UNIQUE") && String(ex).includes("email_norm")) return err("exists", 409, "email");
      if (String(ex).includes("UNIQUE") && String(ex).includes("wallet")) return err("wallet_taken", 409, "wallet");
      throw ex;
    }
    return json({ ok: true, status: statusFor(row), link: `${siteUrl(req)}/?ref=${row.code}` }, { status: 201, cookie: cookieHeader(token) });
  } catch (ex) {
    return fail("join", ex);
  }
}
