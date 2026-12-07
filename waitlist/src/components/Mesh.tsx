"use client";
import { useMemo } from "react";
import { motion, useReducedMotion, useTime, useTransform } from "framer-motion";

function gcd(a: number, b: number): number { return b ? gcd(b, a % b) : a; }
function rosette(c: number, R: number, r: number, d: number, steps = 900) {
  let p = "";
  const k = (R - r) / r;
  const turns = r / gcd(Math.round(R), Math.round(r));
  const total = Math.PI * 2 * turns;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * total;
    const x = c + (R - r) * Math.cos(t) + d * Math.cos(k * t);
    const y = c + (R - r) * Math.sin(t) - d * Math.sin(k * t);
    p += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return p;
}

/** Stoq's mesh: hairline hypotrochoid curves, two counter-rotating layers and a slow breath. Still under reduced motion. */
export function Mesh({ size = 720, className = "", style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  const outer = useMemo(() => [0, 1, 2].map((i) => { const R = 190 - i * 34; return rosette(200, R, Math.round(R / (6 + i * 2)), R * (0.24 + i * 0.03)); }), []);
  const inner = useMemo(() => [0, 1].map((i) => { const R = 150 - i * 30; return rosette(200, R, Math.round(R / (5 + i * 3)), R * (0.3 + i * 0.04)); }), []);
  const reduce = useReducedMotion();
  const t = useTime();
  const rotA = useTransform(t, (v) => (reduce ? 0 : (v / 1000) * 4));
  const rotB = useTransform(t, (v) => (reduce ? 0 : -(v / 1000) * 2.6));
  const breathe = useTransform(t, (v) => (reduce ? 1 : 1 + Math.sin(v / 1600) * 0.02));
  return (
    <div aria-hidden className={`pointer-events-none ${className}`} style={{ width: size, height: size, ...style }}>
      <motion.svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" style={{ rotate: rotA, scale: breathe, opacity: "var(--mesh-o)" as unknown as number }}>
        {outer.map((d, i) => <path key={i} d={d} fill="none" stroke="var(--mesh)" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />)}
      </motion.svg>
      <motion.svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" style={{ rotate: rotB, opacity: "calc(var(--mesh-o) * 0.75)" as unknown as number }}>
        {inner.map((d, i) => <path key={i} d={d} fill="none" stroke="var(--mesh)" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />)}
      </motion.svg>
    </div>
  );
}
