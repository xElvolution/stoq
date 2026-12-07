import './globals.css';
import { RootProvider } from 'fumadocs-ui/provider/next';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: { default: 'Stoq Finance docs', template: '%s | Stoq docs' },
  description: 'How Stoq Finance works: coupons and splits, pools, farms, vaults, fixed yield, loans, Pre-IPO, Dividend Floor, copy trading and predictions on Solana.',
  icons: { icon: '/brand/stoq-favicon.svg' },
};
export const viewport: Viewport = { themeColor: '#0e0820', colorScheme: 'dark' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider theme={{ enabled: false, defaultTheme: 'dark', forcedTheme: 'dark' }} search={{ options: { api: '/api/search' } }}>
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
