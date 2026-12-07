"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

export function CookieBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(!localStorage.getItem("coupon.cookie")); }, []);
  const choose = (v: string) => {
    localStorage.setItem("coupon.cookie", v);
    setShow(false);
  };
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="cookie-banner"
          role="dialog"
          aria-label="Cookie preferences"
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 32, opacity: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
          transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.9, delay: 0.25 }}
          className="on-dark fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-[560px] rounded-[28px] p-5"
          style={{ background: "#110a26", border: "1px solid rgba(255,255,255,0.10)", boxShadow: "0 30px 80px -20px rgba(0,0,0,0.8)" }}
        >
          <div className="text-[16px] font-semibold tracking-[-0.02em]" style={{ color: "rgba(255,255,255,0.92)" }}>We use a few cookies</div>
          <p className="mt-1.5 text-[14px] leading-5" style={{ color: "rgba(255,255,255,0.72)" }}>
            Essential ones keep you signed in. Optional ones remember your choices. No ads.{" "}
            <Link href="/legal/cookies" className="font-semibold underline underline-offset-2" style={{ color: "#b57cff", textDecorationColor: "#9945ff" }}>Learn more</Link>
          </p>
          <div className="mt-4 flex gap-2.5">
            <button type="button" onClick={() => choose("essential")} className="h-12 flex-1 rounded-full text-[14px] font-semibold" style={{ background: "#ffffff", color: "#110a26" }}>Essential only</button>
            <button type="button" onClick={() => choose("all")} className="h-12 flex-1 rounded-full text-[14px] font-semibold" style={{ background: "#9945ff", color: "#ffffff" }}>Accept all</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
