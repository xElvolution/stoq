import { createContext, useContext } from "react";
import type { AuthState } from "./auth-types";

export type { AuthState, LoginMethod } from "./auth-types";

/**
 * Web build of the native app (used for previews and screenshots): Privy's Expo SDK is native only,
 * so the web build runs signed out and points people to the phone app or stoq web to sign in.
 */
const OFF: AuthState = {
  ready: true, available: false, authenticated: false, address: null, label: null, wallet: "none",
  sendEmailCode: async () => { throw new Error("Sign in on the Stoq phone app."); },
  verifyEmailCode: async () => { throw new Error("Sign in on the Stoq phone app."); },
  oauth: async () => { throw new Error("Sign in on the Stoq phone app."); },
  logout: async () => {}, getSolanaProvider: async () => null, getAccessToken: async () => null,
};
const Ctx = createContext<AuthState>(OFF);
export function AuthProvider({ children }: { children: React.ReactNode }) { return <Ctx.Provider value={OFF}>{children}</Ctx.Provider>; }
export const useAuth = () => useContext(Ctx);
