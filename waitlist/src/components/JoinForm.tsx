"use client";
import { useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

type JoinFn = (i: { email: string; x: string; wallet: string; company: string }) => Promise<{ ok: true } | { ok: false; error: string; field?: string }>;

export default function JoinForm({ join, invited }: { join: JoinFn; invited: boolean }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [x, setX] = useState("");
  const [wallet, setWallet] = useState("");
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const hp = useRef<HTMLInputElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim()) { setError({ msg: "Enter your email to join.", field: "email" }); return; }
    setBusy(true);
    setError(null);
    const r = await join({ email, x: more ? x : "", wallet: more ? wallet : "", company: hp.current?.value ?? "" });
    setBusy(false);
    if (!r.ok) {
      setError({ msg: r.error, field: r.field });
      if (r.field === "x" || r.field === "wallet") setMore(true);
    }
  };

  const bad = (f: string) => error?.field === f;

  return (
    <form id="join" onSubmit={submit} noValidate className="mx-auto w-full max-w-[520px]" aria-describedby={error ? `${id}-err` : undefined}>
      {invited && (
        <p className="mb-3 flex items-center justify-center gap-2 text-[13.5px] font-semibold text-ink-2">
          <span className="live-dot shrink-0" aria-hidden /> Invited by a friend. Joining moves them up.
        </p>
      )}
      <div data-invalid={bad("email")} className="join-shell flex flex-col gap-1 rounded-[26px] p-1.5 sm:flex-row sm:items-center sm:rounded-full">
        <label htmlFor={`${id}-email`} className="sr-only">Email address</label>
        <input
          id={`${id}-email`} name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false} required maxLength={254}
          placeholder="you@email.com" value={email} onChange={(e) => { setEmail(e.target.value); if (bad("email")) setError(null); }}
          aria-invalid={bad("email")} className="h-[52px] min-w-0 flex-1 rounded-full px-4 text-center text-[16px] font-medium sm:h-[50px] sm:px-5 sm:text-left"
        />
        <button type="submit" disabled={busy} className="pill relative inline-flex h-[52px] sm:h-[50px] shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold disabled:opacity-80">
          <span className={busy ? "opacity-0" : ""}>Join the list</span>
          {busy && <span aria-hidden className="absolute inset-0 grid place-items-center"><span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" /></span>}
          <span className="sr-only" aria-live="polite">{busy ? "Joining" : ""}</span>
        </button>
      </div>

      {/* bots fill this, people never see it */}
      <div aria-hidden className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
        <label>Company<input ref={hp} name="company" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <div className="mt-3 flex justify-center">
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} aria-controls={`${id}-more`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold text-dim transition-colors hover:text-ink">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className={`transition-transform duration-300 ${more ? "rotate-45" : ""}`}><path d="M12 5v14M5 12h14" /></svg>
          {more ? "Hide the extras" : "Add your X handle or Solana wallet"} <span className="font-medium opacity-80">(optional)</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {more && (
          <motion.div id={`${id}-more`} key="more" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden">
            <div className="grid gap-2 px-0.5 pb-1 pt-2 sm:grid-cols-[0.8fr_1.2fr]">
              <div className="relative">
                <label htmlFor={`${id}-x`} className="sr-only">X handle</label>
                <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-dim">@</span>
                <input id={`${id}-x`} name="x" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={40} placeholder="handle" value={x}
                  onChange={(e) => { setX(e.target.value); if (bad("x")) setError(null); }} aria-invalid={bad("x")}
                  className="field h-[48px] w-full rounded-full pl-9 pr-4 text-[16px] font-medium" />
              </div>
              <div>
                <label htmlFor={`${id}-w`} className="sr-only">Solana wallet address</label>
                <input id={`${id}-w`} name="wallet" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={60} placeholder="Solana wallet address" value={wallet}
                  onChange={(e) => { setWallet(e.target.value); if (bad("wallet")) setError(null); }} aria-invalid={bad("wallet")}
                  className="field mono h-[48px] w-full rounded-full px-4 text-[13px]" />
              </div>
            </div>
            <p className="px-2 pb-1 pt-1 text-center text-[12.5px] leading-snug text-dim">Public address only. We never ask for a seed phrase or a signature.</p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="pt-1" role="alert" aria-live="assertive" id={`${id}-err`}>
        {error && <p className="mt-1 flex items-start justify-center gap-1.5 text-center text-[13.5px] font-semibold leading-snug" style={{ color: "var(--err)" }}>{error.msg}</p>}
      </div>
    </form>
  );
}
