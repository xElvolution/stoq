"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/app/plumb", label: "Board", match: (p: string) => p === "/app/plumb" || (p.startsWith("/app/plumb/") && !p.startsWith("/app/plumb/wallet") && !p.startsWith("/app/plumb/alerts")) },
  { href: "/app/plumb/wallet", label: "Wallet", match: (p: string) => p.startsWith("/app/plumb/wallet") },
  { href: "/app/plumb/alerts", label: "Alerts", match: (p: string) => p.startsWith("/app/plumb/alerts") },
];

/** The three Plumb views, shown at the top of each. */
export function PlumbNav() {
  const path = usePathname() ?? "";
  return (
    <nav aria-label="Plumb" className="-mt-2 flex gap-1">
      {TABS.map((t) => {
        const on = t.match(path);
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className="flex h-11 items-center">
            <span className={"flex h-9 items-center rounded-full px-4 text-[14px] font-medium transition-colors " + (on ? "bg-ink text-bg" : "bg-surface-3 text-dim")}>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
