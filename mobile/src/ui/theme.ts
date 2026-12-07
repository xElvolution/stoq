import { Appearance, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * Stoq design tokens, mirrored from the web app (stoq-ui/app/src/app/globals.css).
 * Two themes: white and black. "system" follows the device. Purple #9945FF is the only accent and goes on
 * primary buttons, key numbers, the active tab and pill states. Nothing green, no uppercase labels.
 */
export type ThemePref = "system" | "light" | "dark";
export const THEME_KEY = "stoq.theme";

const dark = {
  bg: "#000000",
  bg2: "#0a0a0b",
  surface: "#111113",
  surface2: "#18181b",
  surface3: "#222226",
  line: "rgba(255,255,255,0.08)",
  line2: "rgba(255,255,255,0.14)",
  ink: "#f5f5f7",
  dim: "#a1a1aa",
  faint: "#9a9aa3",
  up: "#d4bbff", // gains read in light lilac, never green
  down: "#ff5a6e",
  warn: "#f5b544",
  stock: "#7ab8ff",
  crypto: "#5ec8e5",
  accent: "#9945ff",
  accent2: "#b57cff",
  accentInk: "#ffffff",
  glass: "rgba(24,24,27,0.78)",
  glassEdge: "rgba(255,255,255,0.10)",
  scrim: "rgba(0,0,0,0.6)",
  tint: "rgba(255,255,255,0.06)",
  press: "rgba(255,255,255,0.04)",
  nav: "rgba(17,17,19,0.96)",
};
export type Palette = { [K in keyof typeof dark]: string };

const light: Palette = {
  bg: "#ffffff",
  bg2: "#f7f7f8",
  surface: "#f4f4f5",
  surface2: "#ececee",
  surface3: "#e4e4e7",
  line: "rgba(10,10,10,0.07)",
  line2: "rgba(10,10,10,0.13)",
  ink: "#0a0a0a",
  dim: "#52525b",
  faint: "#5f5f68",
  up: "#5b14b8",
  down: "#c0262d",
  warn: "#8a4b08",
  stock: "#1e4a8a",
  crypto: "#075985",
  accent: "#9945ff",
  accent2: "#7a2fe0",
  accentInk: "#ffffff",
  glass: "rgba(255,255,255,0.92)",
  glassEdge: "rgba(10,10,10,0.08)",
  scrim: "rgba(10,10,10,0.34)",
  tint: "rgba(10,10,10,0.05)",
  press: "rgba(10,10,10,0.04)",
  nav: "rgba(10,10,10,0.96)",
};

/** Charcoal surfaces (the one hero card per screen, the pill nav) keep these in both themes. */
export const onDark: Palette = { ...dark, bg: "#0b0b0c", surface: "#161618", surface2: "#1c1c1f", surface3: "#242428", faint: "#a1a1aa" };

function readPref(): ThemePref {
  try {
    const v = Platform.OS === "web" ? globalThis.localStorage?.getItem(THEME_KEY) : SecureStore.getItem(THEME_KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {}
  return "system";
}

/** Resolved once at launch so every StyleSheet reads the right tokens; changing it reloads the app. */
export const themePref: ThemePref = readPref();
export const scheme: "light" | "dark" = themePref === "system" ? (Appearance.getColorScheme() === "light" ? "light" : "dark") : themePref;
export const isLight = scheme === "light";

export const color: Palette = isLight ? light : dark;

export const font = {
  display: "BricolageGrotesque_700Bold",
  displayMed: "BricolageGrotesque_600SemiBold",
  sans: "Figtree_500Medium",
  sansReg: "Figtree_400Regular",
  sansSemi: "Figtree_600SemiBold",
  sansBold: "Figtree_700Bold",
  mono: "MartianMono_500Medium",
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, page: 16 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 24, pill: 999 } as const;

/** Type scale. Every style sets an explicit color so no text can render invisible. */
export const type = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 44, letterSpacing: -1.2, color: color.ink },
  h1: { fontFamily: font.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.7, color: color.ink },
  h2: { fontFamily: font.displayMed, fontSize: 20, lineHeight: 25, letterSpacing: -0.3, color: color.ink },
  title: { fontFamily: font.sansBold, fontSize: 16, lineHeight: 21, color: color.ink },
  body: { fontFamily: font.sans, fontSize: 15, lineHeight: 21, color: color.ink },
  sub: { fontFamily: font.sans, fontSize: 13, lineHeight: 18, color: color.dim },
  caption: { fontFamily: font.sans, fontSize: 12, lineHeight: 16, color: color.faint },
  fig: { fontFamily: font.sansSemi, fontSize: 15, lineHeight: 20, color: color.ink, fontVariant: ["tabular-nums"] as ("tabular-nums")[] },
} as const;
export type TypeVariant = keyof typeof type;

/** Breakpoint used for three-per-row tiles on tablets and the web build. */
export const WIDE = 768;
