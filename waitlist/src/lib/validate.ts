/** Pure validation helpers, shared by the API and the tests. */

const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com", "10minutemail.net", "temp-mail.org",
  "tempmail.com", "tempmailo.com", "yopmail.com", "yopmail.net", "trashmail.com", "getnada.com", "nada.email", "dispostable.com",
  "maildrop.cc", "throwawaymail.com", "fakeinbox.com", "mintemail.com", "mohmal.com", "emailondeck.com", "spamgourmet.com",
  "mailnesia.com", "tempr.email", "discard.email", "moakt.com", "burnermail.io", "inboxkitten.com", "minuteinbox.com", "tmail.ws",
  "emailfake.com", "mail.tm", "mail.gw", "1secmail.com", "byom.de", "spambox.us", "trbvm.com", "dropmail.me", "anonaddy.me",
]);

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;

export type FieldError = "email" | "email_disposable" | "x" | "wallet";

export function cleanEmail(raw: unknown): { email: string; norm: string } | { error: FieldError } {
  if (typeof raw !== "string") return { error: "email" };
  const email = raw.trim().toLowerCase();
  if (email.length < 6 || email.length > 254 || !EMAIL_RE.test(email)) return { error: "email" };
  const at = email.lastIndexOf("@");
  let local = email.slice(0, at);
  let domain = email.slice(at + 1);
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return { error: "email" };
  if (DISPOSABLE.has(domain)) return { error: "email_disposable" };
  // One person, one place: plus tags never count, and Gmail ignores dots.
  local = local.split("+")[0];
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  if (!local) return { error: "email" };
  return { email, norm: `${local}@${domain}` };
}

export function cleanX(raw: unknown): { x: string | null } | { error: FieldError } {
  if (raw == null || raw === "") return { x: null };
  if (typeof raw !== "string") return { error: "x" };
  let v = raw.trim();
  v = v.replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "").replace(/[/?#].*$/, "").replace(/^@/, "");
  if (!v) return { x: null };
  if (!/^[A-Za-z0-9_]{1,15}$/.test(v)) return { error: "x" };
  return { x: v };
}

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58Len(s: string): number | null {
  let n = BigInt(0);
  for (const ch of s) {
    const i = B58.indexOf(ch);
    if (i < 0) return null;
    n = n * BigInt(58) + BigInt(i);
  }
  let bytes = 0;
  while (n > BigInt(0)) { n >>= BigInt(8); bytes++; }
  for (const ch of s) { if (ch === "1") bytes++; else break; }
  return bytes;
}

export function cleanWallet(raw: unknown): { wallet: string | null } | { error: FieldError } {
  if (raw == null || raw === "") return { wallet: null };
  if (typeof raw !== "string") return { error: "wallet" };
  const v = raw.trim();
  if (!v) return { wallet: null };
  if (v.length < 32 || v.length > 44 || base58Len(v) !== 32) return { error: "wallet" };
  return { wallet: v };
}

export function cleanCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  return /^[A-HJ-NP-Za-km-z2-9]{7}$/.test(v) ? v : null;
}

/** Spreadsheet apps run cells that start with these. Prefix them so an export can never execute. */
export function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
