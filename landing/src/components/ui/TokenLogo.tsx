"use client";
import { useEffect, useState } from "react";
import { TOKEN_LOGOS } from "@/lib/token-logos";
import { CRYPTO_LOGO } from "@/lib/crypto-list";

/** "hdr" and "row" follow the dense tokens (--d-logo, --d-logo-row); a number is a fixed pixel size. */
export type LogoSize = number | "hdr" | "row";
/** numeric sizes of 24px and up follow --d-logo-k (0.86 on dense phones), so every avatar steps down together */
const logoPx = (size: LogoSize) => (size === "hdr" ? "var(--d-logo)" : size === "row" ? "var(--d-logo-row)" : size >= 24 ? `calc(${size}px * var(--d-logo-k, 1))` : size);
const logoNum = (size: LogoSize) => (typeof size === "number" ? size : size === "hdr" ? 36 : 34);

function Monogram({ symbol, size }: { symbol: string; size: LogoSize }) {
  const letter = (symbol.replace(/x$/, "")[0] || "?").toUpperCase();
  return (
    <span aria-hidden data-fallback="logo" data-sym={symbol} className="grid shrink-0 place-items-center rounded-full border border-lime/25 bg-lime/15 font-bold text-lime" style={{ width: logoPx(size), height: logoPx(size), fontSize: Math.max(10, logoNum(size) * 0.42) }}>{letter}</span>
  );
}

export function Logo({ symbol, size = 28 }: { symbol: string; size?: LogoSize }) {
  const src = TOKEN_LOGOS[symbol] ?? TOKEN_LOGOS[symbol.endsWith("x") ? symbol : `${symbol}x`] ?? CRYPTO_LOGO(symbol);
  const [ok, setOk] = useState(!!src);
  useEffect(() => { setOk(!!src); }, [src, symbol]);
  if (!src || !ok) return <Monogram symbol={symbol} size={size} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={logoNum(size)} height={logoNum(size)} loading="eager" decoding="async" onError={() => setOk(false)} className="shrink-0 rounded-full border border-line-2 object-cover bg-surface-2" style={{ width: logoPx(size), height: logoPx(size) }} />
  );
}
