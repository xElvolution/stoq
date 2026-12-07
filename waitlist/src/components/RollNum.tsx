"use client";
import { motion, useReducedMotion } from "framer-motion";

/** A number whose digits roll into place, like a departures board. */
export function RollNum({ value, className = "" }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const s = value.toLocaleString("en-US");
  return (
    <span className={`tnum inline-flex overflow-hidden ${className}`} aria-label={s}>
      {s.split("").map((ch, i) => {
        const d = Number(ch);
        if (Number.isNaN(d)) return <span key={`${i}-${ch}`} aria-hidden>{ch}</span>;
        return (
          <span key={`${s.length}-${i}`} aria-hidden className="relative inline-block h-[1em] leading-none" style={{ width: "0.62em" }}>
            <motion.span className="absolute left-0 top-0 flex w-full flex-col" initial={reduce ? false : { y: "0em" }} animate={{ y: `${-d}em` }} transition={{ type: "spring", stiffness: 90, damping: 18, delay: reduce ? 0 : i * 0.04 }}>
              {Array.from({ length: 10 }, (_, n) => <span key={n} className="block h-[1em] w-full text-center leading-none">{n}</span>)}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}
