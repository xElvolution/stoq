"use client";
import { MarketsProvider } from "./useMarkets";
import { I18nProvider } from "@/lib/i18n";
import { CookieBanner } from "@/components/landing/CookieBanner";

import type { SnapshotResponse } from "@/lib/types";
import type { ChainMarket } from "@/lib/vault/chain-markets";

export default function Providers({ children, initial, initialMarkets: _initialMarkets }: { children: React.ReactNode; initial?: SnapshotResponse | null; initialMarkets?: Record<string, ChainMarket> | null }) {
  return (
    <I18nProvider>
      <MarketsProvider initial={initial}>
        {children}
        <CookieBanner />
      </MarketsProvider>
    </I18nProvider>
  );
}
