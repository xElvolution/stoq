import AppShell from "@/components/app/AppShell";
import { WalletProvider } from "@/lib/wallet";
import { VaultProvider } from "@/components/useVault";
import { TraderProvider } from "@/components/predict/TraderProvider";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <WalletProvider>
      <VaultProvider>
        <TraderProvider>
          <AppShell>{children}</AppShell>
        </TraderProvider>
      </VaultProvider>
    </WalletProvider>
  );
}
