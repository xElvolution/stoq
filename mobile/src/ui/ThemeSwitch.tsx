import { View } from "react-native";
import { Pills } from "./Pills";
import { Txt } from "./Text";
import { setThemePref } from "./themePref";
import { space, themePref, type ThemePref } from "./theme";

const ITEMS = [["system", "System"], ["light", "Light"], ["dark", "Dark"]] as const;

/** White or black theme, or follow the device. Applying a change restarts the app so every screen repaints. */
export function ThemeSwitch() {
  return (
    <View style={{ gap: space.sm }}>
      <Txt v="title">Theme</Txt>
      <Txt v="sub">System follows your phone. The app restarts to apply a change.</Txt>
      <View style={{ marginTop: space.xs }}>
        <Pills<ThemePref> kind="segment" items={ITEMS} value={themePref} onChange={(k) => { void setThemePref(k); }} />
      </View>
    </View>
  );
}
