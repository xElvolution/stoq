"use client";
import { motion, useReducedMotion } from "framer-motion";
import Reveal from "./Reveal";

const STEPS: [string, string][] = [
  ["Join", "Drop your email. You get your place in line straight away."],
  ["Share", "You get a personal link. Post it on X or send it to a friend."],
  ["Move up", "Each friend who joins with it moves you up 10 places. Joins from your own network don't count."],
];

/** The line itself: one place jumps ten spots forward, then the line settles. */
function Line() {
  const reduce = useReducedMotion();
  const N = 16;
  const from = 13, to = 3;
  return (
    <div aria-hidden className="relative mx-auto h-[56px] w-full max-w-[640px]">
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-2" />
      {Array.from({ length: N }, (_, i) => (
        <span key={i} className="absolute top-1/2 h-[10px] w-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${(i / (N - 1)) * 100}%`, background: i === from ? "transparent" : "var(--line-2)" }} />
      ))}
      <motion.span
        className="absolute top-1/2 grid h-[30px] w-[30px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[11px] font-bold text-white"
        style={{ background: "#9945ff", boxShadow: "0 0 0 6px rgba(153,69,255,0.16)" }}
        initial={{ left: `${(from / (N - 1)) * 100}%` }}
        animate={reduce ? { left: `${(to / (N - 1)) * 100}%` } : { left: [`${(from / (N - 1)) * 100}%`, `${(from / (N - 1)) * 100}%`, `${(to / (N - 1)) * 100}%`, `${(to / (N - 1)) * 100}%`] }}
        transition={reduce ? { duration: 0 } : { duration: 5, times: [0, 0.3, 0.6, 1], ease: [0.65, 0, 0.35, 1], repeat: Infinity, repeatDelay: 0.6 }}
      >
        you
      </motion.span>
      <span className="mono absolute -bottom-1 left-0 text-[10.5px] text-dim">front</span>
      <span className="mono absolute -bottom-1 right-0 text-[10.5px] text-dim">back</span>
    </div>
  );
}

export default function Queue() {
  return (
    <section id="how" className="mx-auto max-w-[1180px] px-5 pt-20 sm:px-8 sm:pt-28">
      <Reveal className="text-center">
        <div className="eyebrow">How the line moves</div>
        <h2 className="display mx-auto mt-4 max-w-[14ch] text-[clamp(2.4rem,8.4vw,4.4rem)] leading-[0.96]">Bring a friend. <span className="text-dim">Skip ten.</span></h2>
      </Reveal>
      <Reveal delay={0.1} className="mt-12 sm:mt-14"><Line /></Reveal>
      <ol className="mt-12 grid gap-px overflow-hidden rounded-[24px] border border-line bg-line sm:mt-14 sm:grid-cols-3">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="bg-bg p-6 sm:p-7">
            <span className="mono text-[12px] text-dim">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="mt-3 text-[21px] font-bold tracking-[-0.025em] text-ink">{t}</h3>
            <p className="mt-1.5 text-[15px] leading-[1.5] text-ink-2">{d}</p>
          </li>
        ))}
      </ol>
      <p className="mx-auto mt-6 max-w-[40rem] text-center text-[14px] leading-[1.5] text-dim">Access opens from the front of the line, in waves, as mainnet markets go live. When your wave opens, we email the address you joined with.</p>
    </section>
  );
}
