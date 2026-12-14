"use client";

import Link from "next/link";
import { useMemo } from "react";
import { QHero, QLoading, QPage, QError, QSection } from "@/components/studio/quiet/kit";
import { useAlertNotes, usePush, useBrowserNotifications } from "@/components/alerts/useAlerts";
import { PlumbNav } from "./PlumbNav";
import { Attribution, SessionBadge } from "./parts";
import { GapAlertForm, GapRuleList, useGapRules } from "./GapAlerts";
import { usePlumbBoard } from "./usePlumb";
import { ago } from "./format";

export function PlumbAlerts() {
  const { data, error, loading } = usePlumbBoard();
  const { gaps } = useGapRules();
  const notes = useAlertNotes(null);
  const gapIds = useMemo(() => new Set(gaps.map((g) => g.id)), [gaps]);
  const mine = useMemo(() => notes.filter((n) => gapIds.has(n.ruleId)), [notes, gapIds]);
  const rows = data?.rows ?? [];

  return (
    <QPage
      wide
      title="Plumb"
      info={
        <>
          <p>Pick a token and how far from fair value it must drift. Plumb watches the real gap every minute and tells you once when it crosses, then again only after it has settled back.</p>
          <p>Alerts reach you in the app, as a browser notification while a Stoq tab is open, and as a push message when push is switched on for this device.</p>
        </>
      }
    >
      <PlumbNav />
      {loading && !data && <QLoading label="Loading Plumb" />}
      {!data && !loading && error && <QError label="Plumb" title="Prices are unavailable" message={error} />}
      {data && (
        <>
          <QHero
            dense
            label="Gap alerts on this device"
            aside={<SessionBadge session={data.session} onDark />}
            figure={<span className="fig">{gaps.length}</span>}
            unit={gaps.length === 1 ? "alert" : "alerts"}
            sentence="Checked every minute against the live board. Tokens graded D are never alerted on, because their gap is not trustworthy."
          />
          <div className="grid items-start gap-3 lg:grid-cols-[1.25fr_1fr]">
            <div className="space-y-3">
              <QSection title="New alert"><GapAlertForm rows={rows} /></QSection>
              <QSection title="Your alerts" aside={gaps.length ? gaps.length + " on" : undefined}>
                {gaps.length ? (
                  <div className="rounded-[24px] bg-surface px-4 py-1"><GapRuleList rows={rows} /></div>
                ) : (
                  <div className="rounded-[24px] bg-surface px-5 py-5">
                    <div className="text-[15px] font-semibold text-ink">No gap alerts yet</div>
                    <p className="mt-1 text-[13px] text-dim">Add one above. A good start is a token you hold, set to 0.5% below fair value.</p>
                    <Link href="/app/plumb/wallet" className="mt-3 inline-flex h-10 items-center rounded-full bg-surface-3 px-4 text-[14px] font-semibold text-ink">See your tokens</Link>
                  </div>
                )}
              </QSection>
            </div>
            <div className="space-y-3">
              <Delivery />
              <QSection title="Recent">
                <div className="rounded-[24px] bg-surface px-4 py-1">
                  {mine.length ? (
                    <ul className="divide-y divide-line">
                      {mine.slice(0, 8).map((n) => (
                        <li key={n.id}>
                          <Link href={n.href} className="flex items-start gap-3 py-3">
                            <span className={"mt-1.5 h-2 w-2 shrink-0 rounded-full " + (n.tone === "warn" ? "bg-warn" : "bg-up")} aria-hidden />
                            <span className="min-w-0 flex-1"><span className="block text-[14px] font-semibold text-ink">{n.title}</span><span className="block text-[12.5px] leading-snug text-dim">{n.body}</span></span>
                            <span className="shrink-0 text-[11.5px] text-faint">{ago(n.at)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-4 text-[13px] text-dim">Nothing has fired yet. When a gap crosses one of your lines it shows up here.</p>
                  )}
                </div>
              </QSection>
            </div>
          </div>
        </>
      )}
      <Attribution />
    </QPage>
  );
}

function Delivery() {
  const push = usePush();
  const bn = useBrowserNotifications();
  const bnText = bn.status === "granted" ? "On. A system notification appears while a Stoq tab is open." : bn.status === "denied" ? "Blocked in your browser settings for this site." : bn.status === "unsupported" ? "This browser does not support notifications." : "Off. Turn on to get a system notification while a Stoq tab is open.";
  const pushText = push.status === "on" ? "On. Alerts reach this device with the app closed." : push.status === "unconfigured" ? "Not set up on this server yet. Alerts still arrive in the app and as browser notifications." : push.status === "denied" ? "Blocked in your browser settings for this site." : push.status === "unsupported" ? "This browser does not support web push. On iPhone, add Stoq to the home screen first." : "Off. Turn on to get alerts with the app closed.";
  const row = (title: string, text: string, on: boolean, can: boolean, busy: boolean, toggle: () => void) => (
    <div className="flex items-center gap-3 border-b border-line py-3 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold text-ink">{title}</div>
        <div className="text-[12.5px] leading-snug text-dim">{text}</div>
      </div>
      <button type="button" disabled={!can || busy} onClick={toggle} aria-pressed={on} className={"h-10 shrink-0 rounded-full px-4 text-[13.5px] font-semibold disabled:opacity-40 " + (on ? "bg-up/15 text-up" : "bg-ink text-bg")}>{busy ? "Working" : on ? "On" : "Turn on"}</button>
    </div>
  );
  return (
    <QSection title="Delivery">
      <div className="rounded-[24px] bg-surface px-4 py-1">
        <div className="flex items-center gap-3 border-b border-line py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold text-ink">In the app</div>
            <div className="text-[12.5px] leading-snug text-dim">Always on. The bell and the list below fill as alerts fire.</div>
          </div>
          <span className="inline-flex h-10 shrink-0 items-center rounded-full bg-up/15 px-4 text-[13.5px] font-semibold text-up">On</span>
        </div>
        {row("Browser notifications", bnText, bn.status === "granted", bn.status === "default", false, () => { bn.enable(); })}
        {row("Push, app closed", pushText, push.status === "on", push.status === "off" || push.status === "on", push.status === "busy", () => { if (push.status === "on") push.disable(); else push.enable(); })}
      </div>
    </QSection>
  );
}
