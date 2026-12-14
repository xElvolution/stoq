import { NextResponse } from "next/server";
import { runAlertPass } from "@/lib/alerts/pass";
import { cronAuthorized } from "@/lib/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

// Evaluates every device's alert rules and delivers what fired by web push, keeping the last 30
// notes per device for the app. Call with `Authorization: Bearer $CRON_SECRET` every minute or so.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (!cronAuthorized(req, secret)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const s = await runAlertPass("all");
  return NextResponse.json({ at: new Date().toISOString(), ...s }, { headers: { "Cache-Control": "no-store" } });
}
