"use client";
import { useEffect, useState } from "react";

type Mode = "light" | "dark";
const KEY = "stoq.theme";

function apply(mode: Mode) {
  const d = document.documentElement;
  d.classList.toggle("light", mode === "light");
  d.dataset.theme = mode;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", mode === "light" ? "#ffffff" : "#07060a"));
}

export default function ThemeToggle() {
  const [mode, setMode] = useState<Mode | null>(null);
  useEffect(() => {
    setMode(document.documentElement.classList.contains("light") ? "light" : "dark");
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const f = () => { if (!localStorage.getItem(KEY)) { const m = mq.matches ? "light" : "dark"; apply(m); setMode(m); } };
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const flip = () => {
    const next: Mode = mode === "light" ? "dark" : "light";
    localStorage.setItem(KEY, next);
    apply(next);
    setMode(next);
  };
  return (
    <button type="button" onClick={flip} className="icon-btn" aria-label={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}>
      {mode === "light" ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>
      ) : (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>
      )}
    </button>
  );
}

export const THEME_BOOT = `(function(){try{var t=localStorage.getItem("${KEY}");var m=t==="light"||t==="dark"?t:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");var d=document.documentElement;if(m==="light")d.classList.add("light");d.dataset.theme=m;}catch(e){}})();`;
