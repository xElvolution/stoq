"use client";
import { motion } from "framer-motion";
import { useReducedMotion } from "@/lib/reduced-motion";

/** Rolling figure used on landing cards and product pages. */
export function RollNum({ value, prefix = "$", suffix = "", decimals, className = "" }: { value: number; prefix?: string; suffix?: string; decimals?: number; className?: string }) {
  const reduced = useReducedMotion();
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const dec = decimals ?? (abs >= 1000 ? 0 : Math.abs(safe % 1) > 0.0005 ? 2 : 0);
  const text = abs.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return (
    <span className={`fig inline-flex items-baseline leading-none ${className}`}>
      <span className="sr-only">{`${safe < 0 ? "-" : ""}${prefix}${text}${suffix}`}</span>
      <span aria-hidden className="inline-flex items-baseline">
      {safe < 0 && <span>-</span>}
      {prefix && <span>{prefix}</span>}
      {text.split("").map((ch, i) =>
        ch >= "0" && ch <= "9" ? (
          <span key={`${i}-${text.length}`} className="relative inline-block h-[1em] overflow-hidden" style={{ width: "0.6em" }}>
            <motion.span
              className="absolute left-0 top-0 flex w-full flex-col"
              initial={false}
              animate={{ y: `${-Number(ch)}em` }}
              transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 280, damping: 28, delay: i * 0.025 }}
            >
              {Array.from({ length: 10 }, (_, d) => <span key={d} className="flex h-[1em] items-center justify-center">{d}</span>)}
            </motion.span>
          </span>
        ) : (
          <span key={`${i}-${ch}`}>{ch}</span>
        ),
      )}
      {suffix && <span>{suffix}</span>}
      </span>
    </span>
  );
}
