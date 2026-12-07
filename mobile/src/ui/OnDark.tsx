import { createContext, useContext } from "react";
import { color, onDark, type Palette } from "./theme";

const OnDarkCtx = createContext(false);

/** Wrap a charcoal surface so text and controls inside it read the dark tokens in both themes. */
export function OnDark({ children }: { children: React.ReactNode }) {
  return <OnDarkCtx.Provider value>{children}</OnDarkCtx.Provider>;
}

export function useOnDark() {
  return useContext(OnDarkCtx);
}

/** The palette for the surface a component sits on. */
export function usePalette(): Palette {
  return useContext(OnDarkCtx) ? onDark : color;
}

const TEXT_KEYS: (keyof Palette)[] = ["ink", "dim", "faint", "up", "down", "warn", "stock", "crypto", "accent2"];

/** Maps a page token passed as an override (e.g. color.dim) to its charcoal twin. */
export function toOnDark(c: string): string {
  for (const k of TEXT_KEYS) if (color[k] === c) return onDark[k];
  return c;
}
