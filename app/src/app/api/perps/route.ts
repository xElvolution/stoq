import { NextResponse } from "next/server";
import { perpsState } from "@/lib/perps/server";

export const dynamic = "force-dynamic";

let mem: { at: number; body: string } | null = null;
let inflight: Promise<string> | null = null;

async function getBody() {
  if (mem && Date.now() - mem.at < 15_000) return mem.body;
  inflight ??= perpsState()
    .then((s) => {
      const body = JSON.stringify(s);
      mem = { at: Date.now(), body };
      return body;
    })
    .finally(() => { inflight = null; });
  if (mem) return mem.body;
  return inflight;
}

export async function GET() {
  const body = await getBody();
  return new NextResponse(body, {
    headers: { "content-type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=15, s-maxage=15, stale-while-revalidate=60" },
  });
}
