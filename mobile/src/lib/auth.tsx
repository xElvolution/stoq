import { PrivyProvider, useEmbeddedSolanaWallet, useLoginWithEmail, useLoginWithOAuth, usePrivy, getAccessToken } from "@privy-io/expo";
import { createContext, useContext, useEffect, useMemo } from "react";
import type { AuthState } from "./auth-types";
import { PRIVY_APP_ID, PRIVY_CLIENT_ID } from "./config";

export type { AuthState, LoginMethod } from "./auth-types";

const friendly = (fallback: string) => (e: unknown) => { if (__DEV__) console.warn("[auth]", e); throw new Error(fallback); };
const mask = (email?: string | null) => (email ? email.replace(/^(.).*(@.*)$/, "$1•••$2") : null);

const Ctx = createContext<AuthState | null>(null);

function Bridge({ children }: { children: React.ReactNode }) {
  const { user, isReady, logout } = usePrivy();
  const email = useLoginWithEmail();
  const { login } = useLoginWithOAuth();
  const sol = useEmbeddedSolanaWallet();
  const status = sol.status;
  // Create the embedded Solana wallet on first sign in.
  useEffect(() => {
    if (user && status === "not-created" && "create" in sol && sol.create) sol.create().catch((e: unknown) => { if (__DEV__) console.warn("[auth] create wallet", e); });
  }, [user, status, sol]);
  const address = (sol as { wallets?: { address: string }[] }).wallets?.[0]?.address ?? null;
  const value = useMemo<AuthState>(() => {
    const acct = user?.linked_accounts?.find((a) => a.type === "email" || a.type === "google_oauth" || a.type === "apple_oauth" || a.type === "twitter_oauth") as { type: string; address?: string; email?: string; username?: string } | undefined;
    const label = acct ? (acct.type === "email" ? mask(acct.address) : acct.type === "twitter_oauth" ? (acct.username ? `@${acct.username}` : "X account") : mask(acct.email) ?? "Signed in") : null;
    return {
      ready: isReady,
      available: true,
      authenticated: !!user,
      address,
      label,
      wallet: !user ? "none" : status === "connected" ? "ready" : status === "error" ? "error" : "creating",
      sendEmailCode: async (e) => { await email.sendCode({ email: e }).catch(friendly("Could not send the code. Check the email and try again.")); },
      verifyEmailCode: async (e, code) => { await email.loginWithCode({ email: e, code }).catch(friendly("That code did not work. Try again.")); },
      oauth: async (m) => { await login({ provider: m }).catch(friendly("Sign in was cancelled or failed. Try again.")); },
      logout: async () => { await logout(); },
      getSolanaProvider: async () => {
        const w = (sol as { wallets?: { getProvider: () => Promise<unknown> }[] }).wallets?.[0];
        return w ? w.getProvider() : null;
      },
      getAccessToken: () => getAccessToken(),
    };
  }, [user, isReady, address, status, email, login, logout, sol]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const OFF: AuthState = {
  ready: true, available: false, authenticated: false, address: null, label: null, wallet: "none",
  sendEmailCode: async () => { throw new Error("Sign in is not set up in this build yet."); },
  verifyEmailCode: async () => { throw new Error("Sign in is not set up in this build yet."); },
  oauth: async () => { throw new Error("Sign in is not set up in this build yet."); },
  logout: async () => {}, getSolanaProvider: async () => null, getAccessToken: async () => null,
};

/** Privy with embedded Solana wallets. Without an app id and client id the app runs signed out. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  if (!PRIVY_APP_ID || !PRIVY_CLIENT_ID) return <Ctx.Provider value={OFF}>{children}</Ctx.Provider>;
  return (
    <PrivyProvider appId={PRIVY_APP_ID} clientId={PRIVY_CLIENT_ID} config={{ embedded: { solana: { createOnLogin: "users-without-wallets" } } }}>
      <Bridge>{children}</Bridge>
    </PrivyProvider>
  );
}

export const useAuth = () => useContext(Ctx) ?? OFF;
