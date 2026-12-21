import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "@/components/Providers";
import IntroReveal, { INTRO_BOOT } from "@/components/intro/IntroReveal";
import { getSnapshotFast } from "@/lib/cache";
import { getChainMarketsFast } from "@/lib/vault-cache";

// Every page carries the last good market snapshot in its HTML, so numbers show on first paint.
export const dynamic = "force-dynamic";

// Self-hosted type (see globals.css). The latin files load first on every page.
const FONTS = ["geist-variable", "bricolage-grotesque-latin-wdth-normal", "figtree-latin-wght-normal", "martian-mono-latin-wght-normal"];

export const metadata: Metadata = {
  title: "Stoq Finance · Trade, earn and borrow on stocks and crypto",
  description: "Trade stocks and crypto, open perps, split a stock's dividends into coupons you can sell, earn from pools and vaults, borrow, and predict payouts. All on Solana.",
  openGraph: {
    title: "Stoq Finance · Trade, earn and borrow on stocks and crypto",
    description: "Trade stocks and crypto, open perps, split a stock's dividends into coupons you can sell, earn from pools and vaults, borrow, and predict payouts.",
    siteName: "Stoq Finance",
    type: "website",
  },
  twitter: { card: "summary", title: "Stoq Finance · Trade, earn and borrow on stocks and crypto", description: "Trade stocks and crypto, perps, dividend coupons, earn, borrow and predict. On Solana." },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0e0820" }], colorScheme: "dark light" };
const THEME_BOOT = `(function(){try{var K="coupon.theme",V="coupon.theme.v2",C="coupon.cache",CV="stoq-ui-2026-12-07-b";if(!localStorage.getItem(K)&&!localStorage.getItem(V)){localStorage.setItem(K,"system");}else if(!localStorage.getItem(V)){localStorage.setItem(V,"1");}var t=localStorage.getItem(K)||"system";var mode=t==="light"||t==="dark"?t:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");var d=document.documentElement;if(mode==="light")d.classList.add("light");else d.classList.remove("light");d.setAttribute("data-theme",mode);d.setAttribute("data-ui",CV);var lang=localStorage.getItem("coupon.lang")||"en";d.lang=lang;d.dir=lang==="ar"?"rtl":"ltr";document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",mode==="light"?"#ffffff":"#0e0820")});if(localStorage.getItem(C)!==CV){localStorage.setItem(C,CV);try{if(window.caches)caches.keys().then(function(k){k.forEach(function(x){caches.delete(x)})});if(navigator.serviceWorker)navigator.serviceWorker.getRegistrations().then(function(r){r.forEach(function(x){x.unregister()})});}catch(e){}}}catch(e){}})();`;


export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [initial, initialMarkets] = await Promise.all([getSnapshotFast(), getChainMarketsFast()]);
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {FONTS.map((f) => <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />)}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var f=/[?&]intro=1(?:&|$)/.test(location.search);var s=sessionStorage.getItem("stoq_intro_seen")==="1";var r=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if((f||!s)&&!r){document.documentElement.classList.add("stoq-intro");}}catch(e){}})();` }} />
      </head>
      <body className="noise min-h-screen">
        <IntroReveal />
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
        <Providers initial={initial} initialMarkets={initialMarkets}>{children}</Providers>
      </body>
    </html>
  );
}
