"use client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Mesh } from "./Mesh";
import { StoqGlyph } from "./Brand";
import { RollNum } from "./RollNum";
import JoinForm from "./JoinForm";
import Ticket from "./Ticket";
import { LINKS } from "@/lib/links";
import type { useWaitlist } from "./useWaitlist";

const ease = [0.16, 1, 0.3, 1] as const;

export default function Hero({ w }: { w: ReturnType<typeof useWaitlist> }) {
  const reduce = useReducedMotion();
  const joined = Boolean(w.me);
  const rise = (d: number) => (reduce ? {} : { initial: { y: 22, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { duration: 1, ease, delay: d } });
  const lines = [["Be", "first"], ["at", "the", "open."]];
  return (
    <section id="top" className="relative isolate overflow-hidden pb-6 pt-[104px] sm:pb-20 sm:pt-[132px]">
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="dots absolute inset-0" />
        <Mesh size={980} className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 max-sm:!h-[620px] max-sm:!w-[620px] max-sm:top-[38%]" />
        <div className="hero-fade absolute inset-0" />
      </div>

      <div className={`mx-auto max-w-[1180px] px-5 text-center sm:px-8 ${joined ? "lg:grid lg:grid-cols-[1fr_440px] lg:items-center lg:gap-16 lg:text-left" : ""}`}>
        <div className={`flex flex-col items-center ${joined ? "lg:items-start" : ""}`}>
          <motion.div {...rise(0)} className="inline-flex items-center gap-2 rounded-full border border-line-2 px-3.5 py-1.5 text-[12.5px] font-semibold text-ink-2" style={{ background: "color-mix(in srgb, var(--bg) 70%, transparent)" }}>
            <StoqGlyph size={16} /> Early access <span className="text-dim" aria-hidden>·</span> <span className="text-dim">Mainnet opens in waves</span>
          </motion.div>

          <h1 className={`display mt-6 leading-[0.9] sm:mt-7 ${joined ? "text-[clamp(2.6rem,11vw,5.4rem)] lg:text-[clamp(4rem,7vw,6.6rem)]" : "text-[clamp(3.1rem,14.2vw,8.6rem)]"}`} aria-label="Be first at the open.">
            {lines.map((ln, li) => (
              <span key={li} aria-hidden className="block">
                {ln.map((wd, i) => (
                  <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                    <motion.span className="inline-block" initial={reduce ? false : { y: "105%" }} animate={{ y: "0%" }} transition={{ duration: 1.15, ease, delay: 0.08 + (li * 2 + i) * 0.06 }}>
                      {wd === "open." ? <>open<span style={{ color: "#9945ff" }}>.</span></> : wd}
                    </motion.span>
                    {i < ln.length - 1 && <span>&nbsp;</span>}
                  </span>
                ))}
              </span>
            ))}
          </h1>

          {joined ? (
            <p className="mt-5 hidden max-w-[28rem] text-[17px] font-medium leading-[1.5] text-ink-2 lg:block">Your pass is live. Share your link, and watch your place move as friends join.</p>
          ) : (
            <motion.p {...rise(0.45)} className="mt-5 max-w-[34rem] text-[16.5px] font-medium leading-[1.5] text-ink-2 sm:mt-6 sm:text-[18px]">
              Stoq puts tokenized stocks, perps, prediction markets and the dividends they pay in one balance on Solana. Join the list to get in before everyone else.
            </motion.p>
          )}
          {joined && <div className="hidden lg:block"><Meta w={w} rise={rise} left /></div>}
        </div>

        <motion.div {...rise(0.6)} className={`w-full ${joined ? "mt-6 sm:mt-8 lg:mt-0" : "mt-7 sm:mt-9"}`}>
          <AnimatePresence mode="wait" initial={false}>
            {!w.ready ? (
              <motion.div key="wait" exit={{ opacity: 0 }} className="mx-auto h-[62px] w-full max-w-[520px] rounded-full" style={{ background: "var(--field)", border: "1px solid var(--field-line)" }} aria-hidden />
            ) : w.me ? (
              <motion.div key="ticket" exit={{ opacity: 0 }}><Ticket me={w.me} onForget={w.forget} /></motion.div>
            ) : (
              <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}>
                <JoinForm join={w.join} invited={w.refValid} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <div className={joined ? "lg:hidden" : ""}><Meta w={w} rise={rise} /></div>
      </div>
    </section>
  );
}

function Meta({ w, rise, left = false }: { w: ReturnType<typeof useWaitlist>; rise: (d: number) => object; left?: boolean }) {
  return (
    <motion.div {...rise(0.75)} className={`mt-4 flex flex-col items-center gap-2 text-[13.5px] font-semibold text-dim sm:flex-row sm:gap-5 ${left ? "mt-6 sm:justify-start" : "sm:justify-center"}`}>
      {w.total !== null && w.total > 0 && (
        <span className="inline-flex items-center gap-2 text-ink-2" aria-live="polite">
          <span className="live-dot" aria-hidden />
          <span className="mono text-[13px] text-ink"><RollNum value={w.total} /></span> {w.total === 1 ? "person" : "people"} on the list
        </span>
      )}
      <a href={LINKS.app} className="inline-flex min-h-10 items-center gap-1 transition-colors hover:text-ink">Or try Stoq on devnet now <span aria-hidden>→</span></a>
    </motion.div>
  );
}
