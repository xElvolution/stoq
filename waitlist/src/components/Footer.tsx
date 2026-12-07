"use client";
import { Logo } from "./Brand";
import { LINKS, legal } from "@/lib/links";

export default function Footer({ joined }: { joined: boolean }) {
  const up = (e: React.MouseEvent) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (!joined) setTimeout(() => (document.querySelector("#join input[type=email]") as HTMLInputElement | null)?.focus({ preventScroll: true }), 600);
  };
  const cols: [string, [string, string][]][] = [
    ["Stoq", [[LINKS.main, "Stoq.finance"], [LINKS.app, "Open the app"], [LINKS.docs, "Docs"]]],
    ["Legal", [[legal("terms"), "Terms of use"], [legal("privacy"), "Privacy policy"], [legal("risk"), "Risk disclosure"]]],
  ];
  return (
    <footer className="mt-24 overflow-hidden sm:mt-32">
      <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] border border-line p-6 sm:flex-row sm:items-center sm:p-8" style={{ background: "var(--bg-2)" }}>
          <div>
            <h2 className="display text-[clamp(1.9rem,5.4vw,2.8rem)] leading-[1]">{joined ? "Your place is saved." : "Your seat at the open."}</h2>
            <p className="mt-2 text-[15px] text-ink-2">{joined ? "Share your link to move up the line." : "One email. Takes five seconds."}</p>
          </div>
          <a href="#top" onClick={up} className="pill inline-flex h-[52px] shrink-0 items-center gap-2 rounded-full px-7 text-[15px] font-bold">{joined ? "See my place" : "Join the list"} <span aria-hidden>↑</span></a>
        </div>

        <div className="mt-14 grid gap-10 sm:grid-cols-[1fr_auto]">
          <div className="max-w-[30ch]">
            <a href={LINKS.main} aria-label="Stoq Finance home" className="inline-flex text-ink"><Logo height={26} /></a>
            <p className="mt-3 text-[14px] leading-[1.5] text-dim">The onchain exchange for stocks, crypto and the income they pay.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-12 text-[14px] sm:gap-x-16">
            {cols.map(([h, ls]) => (
              <div key={h}>
                <div className="mb-1 text-[13px] font-semibold text-dim">{h}</div>
                <ul>{ls.map(([href, l]) => <li key={l}><a href={href} className="flex min-h-11 items-center font-semibold text-ink-2 transition-colors hover:text-ink">{l}</a></li>)}</ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[12.5px] text-dim">
          <span>© {new Date().getFullYear()} Stoq. Trading involves risk.</span>
          <a href={LINKS.x} target="_blank" rel="noopener noreferrer" aria-label="Stoq on X" className="grid h-11 w-11 place-items-center rounded-full text-ink-2 transition-colors hover:text-ink">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M4 4l7.2 9.6L4.4 20h1.8l5.8-5.3 4 5.3H20l-7.5-10L19.2 4h-1.8l-5.3 4.9L8.4 4zM6.8 5.3h1.4l9 13.4h-1.4z" /></svg>
          </a>
        </div>
      </div>
      <div aria-hidden className="giant mt-8 select-none text-center text-ink">Sto<span style={{ color: "#9945ff" }}>q</span></div>
    </footer>
  );
}
