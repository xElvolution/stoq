"use client";
import { useState } from "react";
import Reveal from "./Reveal";
import { LINKS, legal } from "@/lib/links";

const QA: [string, React.ReactNode][] = [
  ["When do I get in?", "We open mainnet access in waves, starting from the front of the line. When your wave opens, we email the address you joined with."],
  ["What does it cost to join?", "Nothing. Joining is free and doesn't need a wallet."],
  ["Can I use Stoq today?", <>Yes, on Solana devnet, with test funds from the faucet in the app. Nothing on devnet is real money. <a className="link" href={LINKS.app}>Open the app</a>.</>],
  ["How do referrals work?", "Each friend who joins with your link moves you 10 places closer to the front. Every email counts once, and joins from the same network as yours don't count. Other people are sharing too, so your place updates live as the line moves."],
  ["Why add an X handle or a wallet?", "Both are optional. A handle helps us recognise you when your wave opens, and a wallet lets us tie early access to the address you will trade from. Paste a public address only. We will never ask for a seed phrase or a signature."],
  ["What do you keep, and who sees it?", <>Your email, plus the handle and wallet if you add them. Your network address is only kept as a one-way hash to stop spam. We don't sell or share the list. See the <a className="link" href={legal("privacy")}>privacy policy</a>.</>],
  ["Is trading risky?", <>Yes. Prices move, leverage magnifies losses, and you can lose what you put in. Read the <a className="link" href={legal("risk")}>risk disclosure</a> before you trade.</>],
];

function Item({ q, a, i }: { q: string; a: React.ReactNode; i: number }) {
  const [open, setOpen] = useState(i === 0);
  return (
    <div className="border-b border-line" data-open={open}>
      <h3>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={`faq-${i}`} id={`faq-q-${i}`} className="flex w-full items-center justify-between gap-5 py-5 text-left sm:py-6">
          <span className="text-[17.5px] font-bold leading-snug tracking-[-0.02em] text-ink sm:text-[20px]">{q}</span>
          <span className="faq-plus grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line-2 text-ink" aria-hidden>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </span>
        </button>
      </h3>
      <div id={`faq-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className="faq-a" data-open={open}>
        <div className="overflow-hidden"><p className="max-w-[44rem] pb-6 pr-12 text-[15.5px] leading-[1.6] text-ink-2">{a}</p></div>
      </div>
    </div>
  );
}

export default function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-[1180px] px-5 pt-20 sm:px-8 sm:pt-28">
      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <Reveal>
          <div className="eyebrow">Questions</div>
          <h2 className="display mt-4 text-[clamp(2.4rem,8.4vw,4.4rem)] leading-[0.96]">The fine print, <span className="text-dim">in plain words.</span></h2>
        </Reveal>
        <div className="border-t border-line">{QA.map(([q, a], i) => <Item key={q} q={q} a={a} i={i} />)}</div>
      </div>
    </section>
  );
}
