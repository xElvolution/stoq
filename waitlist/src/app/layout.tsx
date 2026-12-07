import type { Metadata, Viewport } from "next";
import "./globals.css";
import { THEME_BOOT } from "@/components/ThemeToggle";
import { LINKS } from "@/lib/links";

const FONTS = ["bricolage-grotesque-latin-wdth-normal", "figtree-latin-wght-normal", "martian-mono-latin-wght-normal"];
const title = "Stoq Finance · Early access";
const description = "Get in before mainnet opens. Stoq puts tokenized stocks, perps, prediction markets and the dividends they pay in one balance on Solana.";

export const metadata: Metadata = {
  metadataBase: new URL(LINKS.site),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, siteName: "Stoq Finance", type: "website", url: "/", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Stoq Finance early access" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#07060a" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {FONTS.map((f) => <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />)}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-screen bg-bg text-ink">{children}</body>
    </html>
  );
}
