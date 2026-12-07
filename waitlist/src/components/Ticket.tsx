"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { StoqGlyph } from "./Brand";
import { RollNum } from "./RollNum";
import type { Me } from "./useWaitlist";

const BUMP = 10;

export default function Ticket({ me, onForget }: { me: Me; onForget: () => void }) {
  const { status, link } = me;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); } catch {
      const t = document.createElement("textarea"); t.value = link; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const text = `I'm #${status.position.toLocaleString("en-US")} in line for Stoq: stocks, perps, predictions and the dividends they pay, in one balance on Solana. Join with my link and I move up ${BUMP} places.`;
  const share = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`;
  const shortLink = link.replace(/^https?:\/\//, "");
  const no = String(status.number).padStart(5, "0");

  return (
    <motion.section
      aria-label="Your place in line" initial={{ opacity: 0, y: 28, rotate: -1.2, scale: 0.97 }} animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 120, damping: 18 }}
      className="receipt relative mx-auto w-full max-w-[440px] rounded-[26px] text-left"
    >
      <div className="px-5 pb-5 pt-5 sm:px-7 sm:pt-6">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-[13px] font-bold"><StoqGlyph size={22} /> Early access pass</span>
          <span className="mono r-dim text-[11px]">No. {no}</span>
        </div>
        <p className="mt-5 text-[13.5px] font-semibold r-dim">{me.again ? "Welcome back. Your place in line" : "You're in. Your place in line"}</p>
        <div className="display mt-1 flex items-baseline text-[76px] leading-[0.9] sm:text-[92px]">
          <span className="r-accent mr-1 text-[0.6em]">#</span><RollNum value={status.position} />
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-[12.5px]">
          <div><dt className="r-dim font-semibold">Ahead of you</dt><dd className="mono mt-1 text-[14px] tnum">{status.ahead.toLocaleString("en-US")}</dd></div>
          <div><dt className="r-dim font-semibold">Behind you</dt><dd className="mono mt-1 text-[14px] tnum">{status.behind.toLocaleString("en-US")}</dd></div>
          <div><dt className="r-dim font-semibold">Friends in</dt><dd className="mono mt-1 text-[14px] tnum">{status.refs.toLocaleString("en-US")}</dd></div>
        </dl>
      </div>

      <div className="relative">
        <span className="notch -left-[11px]" aria-hidden />
        <span className="notch -right-[11px]" aria-hidden />
        <div className="r-rule mx-5 sm:mx-7" />
      </div>

      <div className="px-5 pb-5 pt-5 sm:px-7 sm:pb-6">
        <p className="text-[15px] font-bold leading-snug">Move up {BUMP} places for every friend who joins with your link.</p>
        <div className="r-field mt-3 flex items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5">
          <span className="mono min-w-0 flex-1 truncate text-[12.5px]" title={link}>{shortLink}</span>
          <button type="button" onClick={copy} className="r-pill inline-flex h-9 shrink-0 items-center rounded-full px-4 text-[13px] font-bold" aria-live="polite">{copied ? "Copied" : "Copy"}</button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={share} target="_blank" rel="noopener noreferrer" className="r-pill inline-flex h-12 items-center justify-center gap-2 rounded-full text-[14.5px] font-bold">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M4 4l7.2 9.6L4.4 20h1.8l5.8-5.3 4 5.3H20l-7.5-10L19.2 4h-1.8l-5.3 4.9L8.4 4zM6.8 5.3h1.4l9 13.4h-1.4z" /></svg>
            Share on X
          </a>
          <button type="button" onClick={copy} className="r-ghost inline-flex h-12 items-center justify-center rounded-full text-[14.5px] font-bold">{copied ? "Link copied" : "Copy link"}</button>
        </div>
        <p className="r-dim mt-4 text-[12.5px] leading-snug">
          This page updates live as friends join. Your place is saved in this browser. <button type="button" onClick={onForget} className="r-link font-semibold">Not you?</button>
        </p>
      </div>
    </motion.section>
  );
}
