import Reveal from "./Reveal";
import Phone from "./Phone";
import { LINKS } from "@/lib/links";

const ROWS: [string, string, string][] = [ // title, line, app route
  ["Stocks, any hour", "Buy and sell tokenized xStocks like NVIDIA, Apple and the S&P 500 around the clock, settled on Solana.", "markets"],
  ["Perps up to 20x", "Go long or short on stocks and crypto from the same balance, marked to Pyth prices.", "perps"],
  ["Predict", "Trade on real outcomes, down to a stock's next dividend. Markets settle on Pyth prices.", "predictions"],
  ["Split", "Pull a stock apart into its share and its next year of dividends. Keep one, sell the other.", "split"],
  ["Earn", "Pools, vaults and fixed-yield coupons that pay from real dividends and swap fees.", "earn"],
  ["Income Autopilot", "Pick a monthly income and get a coupon mix built to pay it.", "autopilot"],
  ["Pre-IPO", "Exposure to private companies before they list.", "preipo"],
  ["Your keys, always", "Self-custody. You sign every transaction, and every reserve and payout is checked on chain.", "proof"],
];

export default function Features() {
  return (
    <section id="what" className="mx-auto max-w-[1180px] px-5 pb-6 pt-16 sm:px-8 sm:pt-28">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <Reveal>
          <div className="eyebrow">What you get</div>
          <h2 className="display mt-4 text-[clamp(2.4rem,8.4vw,4.4rem)] leading-[0.96]">One balance.<br /><span className="text-dim">Every market.</span></h2>
          <p className="mt-5 max-w-[26rem] text-[16px] leading-[1.55] text-ink-2">The whole of Stoq, from the first day your wave opens. Built on Solana, priced by Pyth, and yours to hold in your own wallet.</p>
          <Phone className="mt-10 lg:ml-0 lg:mt-12" />
        </Reveal>
        <ol className="border-t border-line">
          {ROWS.map(([t, d, route], i) => (
            <li key={t} className="feat-row border-b border-line">
              <Reveal delay={Math.min(i, 4) * 0.04}>
                <a href={`${LINKS.app.replace(/\/$/, "")}/${route}`} aria-label={`${t}: open it in the app on devnet`} className="group grid grid-cols-[2.25rem_1fr_auto] items-start gap-x-3 py-5 sm:grid-cols-[3rem_1fr_auto] sm:gap-x-5 sm:py-6">
                  <span className="feat-idx mono pt-[5px] text-[12px] text-dim transition-colors duration-300">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h3 className="feat-title text-[20px] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-[23px]">{t}</h3>
                    <p className="mt-1.5 max-w-[34rem] text-[15px] leading-[1.5] text-ink-2">{d}</p>
                  </div>
                  <span aria-hidden className="feat-go mt-0.5 grid h-9 w-9 place-items-center rounded-full border border-line-2 text-dim transition-all duration-300 group-hover:border-transparent group-hover:bg-[var(--pill-bg)] group-hover:text-[var(--pill-ink)]">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M8 7h9v9" /></svg>
                  </span>
                </a>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
