import { NextRequest, NextResponse } from "next/server";
import { clientIp, rateLimit, tooMany } from "@/lib/security";
import { isWallet, issueChallenge, verifyAndLink, worldStatus, type WorldFail } from "@/lib/world/server";

export const dynamic = "force-dynamic";

const MSG: Record<WorldFail["code"], string> = {
  not_configured: "World ID is not set up on this server yet",
  bad_request: "That request was not valid",
  bad_challenge: "That check expired, please try again",
  bad_wallet_proof: "Your wallet did not confirm the link, please try again",
  failed: "World could not verify that proof, please try again",
  taken: "This World ID is already linked to another Stoq wallet",
  unavailable: "World is not reachable right now, please try again shortly",
};
const fail = (f: WorldFail) => NextResponse.json({ error: MSG[f.code], code: f.code }, { status: f.status });

/** GET /api/world?wallet=ADDRESS: is World ID on, and is this wallet a verified human */
export async function GET(req: NextRequest) {
  const rl = rateLimit(`world:get:${clientIp(req)}`, 120, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const wallet = req.nextUrl.searchParams.get("wallet");
  if (!isWallet(wallet)) return NextResponse.json({ error: MSG.bad_request, code: "bad_request" }, { status: 400 });
  try {
    return NextResponse.json(await worldStatus(wallet), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("[world] status failed", e instanceof Error ? e.message : e);
    return fail({ ok: false, status: 502, code: "unavailable" });
  }
}

/**
 * POST { op: "challenge", wallet }  -> the signed request IDKit needs, valid once, for that wallet
 * POST { op: "verify", wallet, signedTx, idkitResponse } -> checks the proof with World and links the human to the wallet
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(`world:post:${clientIp(req)}`, 20, 60_000);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const body = (await req.json().catch(() => null)) as { op?: string; wallet?: unknown; signedTx?: unknown; idkitResponse?: unknown } | null;
  if (!body || !isWallet(body.wallet)) return fail({ ok: false, status: 400, code: "bad_request" });
  try {
    if (body.op === "challenge") {
      const c = await issueChallenge(body.wallet);
      if (!c) return fail({ ok: false, status: 503, code: "not_configured" });
      return NextResponse.json(c, { headers: { "cache-control": "no-store" } });
    }
    if (body.op === "verify") {
      const r = await verifyAndLink({ wallet: body.wallet, signedTx: body.signedTx, idkitResponse: body.idkitResponse });
      if (!r.ok) return fail(r);
      return NextResponse.json({ ok: true, already: r.already });
    }
  } catch (e) {
    console.error("[world] request failed", e instanceof Error ? e.message : e);
    return fail({ ok: false, status: 502, code: "unavailable" });
  }
  return fail({ ok: false, status: 400, code: "bad_request" });
}
