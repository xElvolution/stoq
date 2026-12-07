import "server-only";
import crypto from "node:crypto";
import { getDb } from "./db";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

export function newCode(): string {
  const bytes = crypto.randomBytes(7);
  let s = "";
  for (const b of bytes) s += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return s;
}

export function newToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

let warnedSalt = false;
function salt(): string {
  const s = process.env.WAITLIST_IP_SALT?.trim();
  if (s) return s;
  if (!warnedSalt && process.env.NODE_ENV === "production") { console.warn("[waitlist] WAITLIST_IP_SALT is not set"); warnedSalt = true; }
  return "stoq-waitlist-local";
}

export function clientIp(req: Request): string {
  const h = req.headers;
  const real = h.get("x-real-ip")?.trim();
  if (real) return real;
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return "unknown";
}

export function ipHash(req: Request): string {
  return crypto.createHmac("sha256", salt()).update(clientIp(req)).digest("hex").slice(0, 32);
}

/** Fixed-window counter kept in SQLite, so limits survive restarts and work across workers. */
export function rateLimit(key: string, limit: number, windowSec: number): boolean {
  const d = getDb();
  const w = Math.floor(Date.now() / 1000 / windowSec);
  d.prepare("INSERT INTO rate (k, w, n) VALUES (?, ?, 1) ON CONFLICT(k, w) DO UPDATE SET n = n + 1").run(key, w);
  const n = (d.prepare("SELECT n FROM rate WHERE k = ? AND w = ?").get(key, w) as { n: number }).n;
  if (Math.random() < 0.02) d.prepare("DELETE FROM rate WHERE w < ? AND k LIKE ?").run(w - 2, key.split(":")[0] + ":%");
  return n <= limit;
}

export const COOKIE = "stoq_wl";

export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function cookieHeader(token: string | null): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  if (!token) return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`;
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`;
}

export function json(body: unknown, init: ResponseInit & { cookie?: string } = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  if (init.cookie) headers.append("set-cookie", init.cookie);
  return new Response(JSON.stringify(body), { status: init.status ?? 200, headers });
}

/** Users only ever see one plain line. The detail stays in the server log. */
export function fail(where: string, err: unknown): Response {
  console.error(`[waitlist] ${where}`, err);
  return json({ ok: false, error: "Something went wrong on our side. Please try again in a moment." }, { status: 500 });
}

/** Reject cross-site posts. Same-origin browsers always send Origin on POST. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const o = new URL(origin).host;
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const site = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).host : null;
    return o === host || (site !== null && o === site);
  } catch {
    return false;
  }
}

export function siteUrl(req: Request): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (env) return env.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost";
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
