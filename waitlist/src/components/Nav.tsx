"use client";
import { useEffect, useState } from "react";
import { Logo } from "./Brand";
import ThemeToggle from "./ThemeToggle";
import { LINKS } from "@/lib/links";

export default function Nav({ joined }: { joined: boolean }) {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const f = () => setSolid(window.scrollY > 12);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const toForm = (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById("top")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => (document.querySelector("#join input[type=email]") as HTMLInputElement | null)?.focus({ preventScroll: true }), 450);
  };
  return (
    <header className={`hdr fixed inset-x-0 top-0 z-50 ${solid ? "solid" : ""}`}>
      <div className="mx-auto flex h-[64px] max-w-[1180px] items-center justify-between px-4 sm:px-8">
        <a href={LINKS.main} className="flex min-h-11 items-center text-ink" aria-label="Stoq Finance home"><Logo height={24} /></a>
        <nav aria-label="Stoq" className="hidden items-center gap-8 text-[14px] font-semibold text-dim md:flex">
          <a href={LINKS.main} className="transition-colors hover:text-ink">Stoq.finance</a>
          <a href={LINKS.docs} className="transition-colors hover:text-ink">Docs</a>
          <a href={LINKS.app} className="transition-colors hover:text-ink">App on devnet</a>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {joined ? (
            <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="pill inline-flex h-10 items-center rounded-full px-4 text-[14px] font-bold">My place</a>
          ) : (
            <a href="#join" onClick={toForm} className="pill inline-flex h-10 items-center rounded-full px-4 text-[14px] font-bold">Join the list</a>
          )}
        </div>
      </div>
    </header>
  );
}
