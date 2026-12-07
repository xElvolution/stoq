export type LoginMethod = "email" | "google" | "apple" | "twitter";

export interface AuthState {
  /** SDK finished restoring the session. */
  ready: boolean;
  /** Privy is configured for this build (app id and client id present, native platform). */
  available: boolean;
  authenticated: boolean;
  /** Embedded Solana wallet address (devnet), once created. */
  address: string | null;
  /** Short label for the signed in account (masked email or provider), never shown raw in logs. */
  label: string | null;
  /** Wallet status: "none" | "creating" | "ready" | "error". */
  wallet: "none" | "creating" | "ready" | "error";
  /** Email OTP: send the code, then verify. Throws a friendly Error on failure. */
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  /** OAuth sign in (Google, Apple, X). */
  oauth: (m: Exclude<LoginMethod, "email">) => Promise<void>;
  logout: () => Promise<void>;
  /**
   * Embedded Solana wallet provider (Privy). Use provider.request({ method: "signAndSendTransaction",
   * params: { transaction, connection } }) with a devnet Connection. Null on web or signed out.
   */
  getSolanaProvider: () => Promise<unknown | null>;
  /** Privy access token for authenticated API routes, or null. */
  getAccessToken: () => Promise<string | null>;
}
