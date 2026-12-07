import Constants from "expo-constants";
import { Platform } from "react-native";

type Extra = { privyAppId?: string; privyClientId?: string; apiBase?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/**
 * Base URL of the Stoq web app whose /api routes this app reuses (the Vercel project).
 * On the web build an empty base means same origin (served behind the API proxy).
 */
export const API_BASE = (process.env.EXPO_PUBLIC_API_BASE ?? extra.apiBase ?? "").replace(/\/$/, "") || (Platform.OS === "web" ? "" : "");
export const PRIVY_APP_ID = process.env.EXPO_PUBLIC_PRIVY_APP_ID ?? extra.privyAppId ?? "";
export const PRIVY_CLIENT_ID = process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID ?? extra.privyClientId ?? "";
export const SOLANA_CLUSTER = "devnet" as const;
export const DEVNET_RPC = process.env.EXPO_PUBLIC_SOLANA_RPC ?? "https://api.devnet.solana.com";
