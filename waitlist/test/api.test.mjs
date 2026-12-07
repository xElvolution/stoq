// End-to-end API checks against a running server: BASE=http://localhost:3571 ADMIN=... node --test test/
import test from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE || "http://localhost:3571";
const ADMIN = process.env.ADMIN || "";
const run = Date.now().toString(36);
let ipN = 10;
const ip = () => `198.51.100.${ipN++}`;
const post = (body, { from = ip(), cookie } = {}) => fetch(`${BASE}/api/join`, { method: "POST", headers: { "content-type": "application/json", "x-real-ip": from, origin: BASE, ...(cookie ? { cookie } : {}) }, body: JSON.stringify({ t: 5000, ...body }) });
const cookieOf = (r) => (r.headers.get("set-cookie") || "").split(";")[0];

test("rejects bad input with plain messages", async () => {
  for (const [body, field] of [[{ email: "nope" }, "email"], [{ email: `a${run}@mailinator.com` }, "email"], [{ email: `x${run}@ex.com`, x: "this handle is far too long" }, "x"], [{ email: `w${run}@ex.com`, wallet: "0xdeadbeef" }, "wallet"]]) {
    const r = await post(body); const j = await r.json();
    assert.equal(r.status, 400); assert.equal(j.ok, false); assert.equal(j.field, field); assert.ok(!/stack|sqlite|error:/i.test(j.error));
  }
});

test("bots: honeypot and instant posts are refused", async () => {
  assert.equal((await post({ email: `hp${run}@ex.com`, company: "Acme" })).status, 400);
  assert.equal((await post({ email: `fast${run}@ex.com`, t: 100 })).status, 400);
});

test("cross-site posts are refused", async () => {
  const r = await fetch(`${BASE}/api/join`, { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example", "x-real-ip": ip() }, body: JSON.stringify({ email: `cs${run}@ex.com`, t: 5000 }) });
  assert.equal(r.status, 403);
});

test("join, dedupe, referral and position", async () => {
  const a = await post({ email: `Ada.${run}+news@gmail.com`, x: "@stoq_test", wallet: "So11111111111111111111111111111111111111112" }, { from: "203.0.113.1" });
  assert.equal(a.status, 201);
  const ja = await a.json(); const ca = cookieOf(a);
  assert.ok(ja.status.position >= 1 && ja.link.includes(`?ref=${ja.status.code}`));

  // the same person with dots and a plus tag is one place, and nobody else can read it
  const dupe = await post({ email: `ada${run}@googlemail.com` }, { from: "203.0.113.2" });
  assert.equal(dupe.status, 409);
  const mine = await post({ email: `ada${run}@gmail.com` }, { from: "203.0.113.1", cookie: ca });
  assert.equal(mine.status, 200); assert.equal((await mine.json()).status.code, ja.status.code);

  // wallet is one per list
  assert.equal((await post({ email: `other${run}@ex.com`, wallet: "So11111111111111111111111111111111111111112" })).status, 409);

  // fill the line so referrals have room to move
  for (let i = 0; i < 12; i++) assert.equal((await post({ email: `fill${i}.${run}@ex.com` }, { from: `192.0.2.${i + 1}` })).status, 201);
  const b = await post({ email: `bob${run}@ex.com` }, { from: "203.0.113.50" });
  const jb = await b.json(); const cb = cookieOf(b);
  const before = jb.status.position;

  // a friend from another network counts; one from Bob's own network does not
  const f1 = await post({ email: `friend1${run}@ex.com`, ref: jb.status.code }, { from: "203.0.113.60" });
  assert.equal(f1.status, 201);
  const self = await post({ email: `bob2${run}@ex.com`, ref: jb.status.code }, { from: "203.0.113.50" });
  assert.equal(self.status, 201);
  const me = await (await fetch(`${BASE}/api/me`, { headers: { cookie: cb, "x-real-ip": "203.0.113.50" } })).json();
  assert.equal(me.status.refs, 1);
  assert.ok(me.status.position <= before - Math.min(10, before - 1), `moved from ${before} to ${me.status.position}`);
  assert.equal(me.status.ahead + 1, me.status.position);
  assert.equal(me.status.behind, me.status.total - me.status.position);
});

test("stats is a real count and validates invite codes", async () => {
  const j = await (await fetch(`${BASE}/api/stats?ref=AAAAAAA`)).json();
  assert.equal(typeof j.total, "number"); assert.equal(j.refValid, false);
});

test("rate limit holds", async () => {
  const from = "203.0.113.99"; let limited = false;
  for (let i = 0; i < 8; i++) { const r = await post({ email: `rl${i}.${run}@ex.com` }, { from }); if (r.status === 429) { limited = true; assert.match((await r.json()).error, /Too many tries/); break; } }
  assert.ok(limited);
});

test("admin export needs the token", async () => {
  assert.equal((await fetch(`${BASE}/api/admin/export`)).status, 404);
  assert.equal((await fetch(`${BASE}/api/admin/export`, { headers: { authorization: "Bearer wrong-token-wrong-token" } })).status, 404);
  if (!ADMIN) return;
  const r = await fetch(`${BASE}/api/admin/export`, { headers: { authorization: `Bearer ${ADMIN}` } });
  assert.equal(r.status, 200); assert.match(r.headers.get("content-type"), /text\/csv/);
  const csv = await r.text();
  assert.ok(csv.startsWith("position,number,email,x_handle,wallet,referral_code"));
  assert.ok(csv.includes(`bob${run}@ex.com`));
});
