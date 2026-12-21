"use client";
import { useEffect, useRef, useState } from "react";
import { StoqGlyph, StoqWordmark } from "@/components/brand/Stoq";

const KEY = "stoq_intro_seen";
const HOLD_MS = 560;
const REVEAL_MS = 820;
const LOGO_FADE_MS = 260;

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function maskFor(r: number, w: number, h: number) {
  if (r <= 0) return "none";
  const cx = -0.015 * w;
  const cy = 0.2 * h;
  const feather = Math.max(1.5, r * 0.012);
  const g = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${Math.max(0, r - feather)}px, #000 ${r + feather}px)`;
  return g;
}

/**
 * Opening reveal: the Stoq mark holds on the deep brand surface, then a circle
 * blooms from the left edge and grows across the screen to uncover the page.
 * Plays once per browser session, can be replayed with ?intro=1, and is skipped
 * when the visitor prefers reduced motion.
 */
export default function IntroReveal() {
  const [mounted, setMounted] = useState(true);
  const curtain = useRef<HTMLDivElement>(null);
  const logo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("stoq-intro")) setMounted(false);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("stoq-intro")) return;
    try { sessionStorage.setItem(KEY, "1"); } catch {}

    let raf = 0;
    let start = 0;
    const finish = () => {
      root.classList.remove("stoq-intro");
      setMounted(false);
    };
    const tick = (now: number) => {
      if (!start) start = now;
      const t = now - start;
      const c = curtain.current;
      const l = logo.current;
      if (!c) { finish(); return; }
      const w = window.innerWidth;
      const h = window.innerHeight;

      if (l) {
        const lp = Math.min(1, Math.max(0, (t - HOLD_MS + 60) / LOGO_FADE_MS));
        const e = easeOutCubic(lp);
        l.style.opacity = String(1 - e);
        l.style.transform = `translate3d(${e * 26}px, ${-e * 34}px, 0) scale(${1 - e * 0.18})`;
      }

      if (t >= HOLD_MS) {
        const p = Math.min(1, (t - HOLD_MS) / REVEAL_MS);
        const cx = -0.015 * w;
        const cy = 0.2 * h;
        const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.04;
        const r = easeOutExpo(p) * maxR;
        const m = maskFor(r, w, h);
        c.style.webkitMaskImage = m;
        c.style.maskImage = m;
        if (p >= 1) { finish(); return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const safety = window.setTimeout(finish, HOLD_MS + REVEAL_MS + 1500);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(safety); };
  }, []);

  if (!mounted) return null;
  return (
    <div className="stoq-intro-overlay" aria-hidden="true">
      <div ref={curtain} className="stoq-intro-curtain" />
      <div ref={logo} className="stoq-intro-logo">
        <StoqGlyph size={64} />
        <StoqWordmark height={40} />
      </div>
    </div>
  );
}
