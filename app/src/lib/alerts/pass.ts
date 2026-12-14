import "server-only";
// One pass over every stored device: evaluate its rules against live facts, deliver what fired by web push
// and keep the last 30 notes per device for the app. Used by the cron route (every rule kind) and by the Plumb
// engine's own minute timer (gap rules only), so gap alerts reach people without any external cron.
import { allDevices, putDevice } from "./store";
import { evaluate, type Facts } from "./evaluate";
import { alertsConn, ownerFacts, sharedFacts } from "./facts";
import { pushNote } from "./push";
import { gapFacts } from "@/lib/plumb/gaps";
import type { Rule } from "./types";

let chain: Promise<unknown> = Promise.resolve();

/** Passes never overlap inside one server, so two timers cannot overwrite each other's per rule state. */
export function runAlertPass(scope: "all" | "gap") {
  const p = chain.then(() => pass(scope));
  chain = p.catch(() => undefined);
  return p;
}

async function pass(scope: "all" | "gap") {
  const devices = await allDevices();
  const wanted = (r: Rule) => scope === "all" || r.kind === "gap";
  const active = devices.filter((d) => d.rules.some(wanted));
  const stats = { devices: devices.length, fired: 0, sent: 0, dropped: 0 };
  if (!active.length) return stats;
  const conn = scope === "all" ? alertsConn() : null;
  const sh = scope === "all" ? await sharedFacts() : null;
  const gaps = gapFacts();
  for (const d of active) {
    const rules = d.rules.filter(wanted);
    const own = sh && conn && rules.some((r) => r.kind === "liq" || r.kind === "health") ? await ownerFacts(conn, sh, d.owners) : { perps: [], loans: [] };
    const facts: Facts = sh
      ? { ...sh, ...own, gaps }
      : { now: Date.now(), prices: {}, dividends: {}, perps: [], loans: [], competitionsOpen: false, gaps };
    const { notes, state } = evaluate(rules, facts, d.state);
    stats.fired += notes.length;
    let drop = false;
    for (const n of notes) {
      const r = await pushNote(d, n);
      if (r === "sent") stats.sent++;
      if (r === "gone") drop = true;
    }
    if (drop) stats.dropped++;
    if (!notes.length && JSON.stringify(state) === JSON.stringify(d.state)) continue;
    await putDevice({ ...d, subscription: drop ? null : d.subscription, state, notes: [...notes, ...d.notes].slice(0, 30), updated: Date.now() });
  }
  return stats;
}
