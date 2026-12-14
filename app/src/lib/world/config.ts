/**
 * World ID settings, read from the environment. All four server values come from the World Developer Portal.
 * Without them the feature reports itself as not configured and nothing is gated.
 */
export interface WorldConfig {
  appId: string;
  rpId: string;
  /** hex signing key from the Developer Portal, server only */
  signingKey: string;
  /** the action the proofs are scoped to: one human can verify once per action */
  action: string;
  /** "production" for real World IDs, "staging" for the World simulator */
  env: "production" | "staging";
}

export function worldConfig(): WorldConfig | null {
  const appId = (process.env.WORLD_APP_ID ?? "").trim();
  const rpId = (process.env.WORLD_RP_ID ?? "").trim();
  // tolerate a stray leading backslash or quotes around the key, and the 0x prefix the SDK accepts either way
  const signingKey = (process.env.WORLD_RP_SIGNING_KEY ?? "").trim().replace(/^[\\"']+/, "").replace(/["']+$/, "");
  if (!/^app_[A-Za-z0-9_]+$/.test(appId) || !/^rp_[A-Za-z0-9_]+$/.test(rpId) || !signingKey) return null;
  const action = (process.env.WORLD_ACTION ?? "").trim() || "stoq-verified-human";
  const env = (process.env.WORLD_ENV ?? "").trim() === "staging" ? "staging" : "production";
  return { appId, rpId, signingKey, action, env };
}

/** what the browser may see: never the signing key */
export function publicWorldConfig(c: WorldConfig) {
  return { appId: c.appId, rpId: c.rpId, action: c.action, environment: c.env };
}
