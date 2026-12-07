import { reloadAppAsync } from "expo";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { THEME_KEY, themePref, type ThemePref } from "./theme";

export { themePref };

/** Saves the theme choice and restarts the JS bundle so every screen picks up the new tokens. */
export async function setThemePref(pref: ThemePref) {
  if (pref === themePref) return;
  try {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(THEME_KEY, pref);
    else await SecureStore.setItemAsync(THEME_KEY, pref);
  } catch {}
  if (Platform.OS === "web") { globalThis.location?.reload(); return; }
  await reloadAppAsync("Theme changed");
}
