import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { tap } from "./haptics";
import { Mesh } from "./Mesh";
import { OnDark } from "./OnDark";
import { color, isLight, onDark, radius, space } from "./theme";

export interface CardProps {
  children: React.ReactNode;
  /** "flat" plain surface, "glass" raised glass with a soft edge and top sheen, "hero" the charcoal card (both themes) with the moving mesh in its corner. */
  tone?: "flat" | "glass" | "hero";
  /** Inner padding. Defaults to 16. Use 0 for list cards. */
  pad?: number;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Base surface. Height always fits content: never give a Card a fixed height. */
export function Card({ children, tone = "flat", pad = space.lg, onPress, style, accessibilityLabel }: CardProps) {
  const body = (
    <View style={[s.base, tone === "glass" && s.glass, tone === "hero" && s.hero, { padding: pad }, style]}>
      {tone === "hero" && (
        <LinearGradient pointerEvents="none" colors={["#2a2a2b", "#161617", "#0d0d0e"]} locations={[0, 0.46, 1]} style={[StyleSheet.absoluteFill, { borderRadius: radius.xl }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      )}
      {tone === "glass" && !isLight && (
        <LinearGradient pointerEvents="none" colors={["rgba(255,255,255,0.06)", "rgba(255,255,255,0)"]} style={[StyleSheet.absoluteFill, { borderRadius: radius.xl }]} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} />
      )}
      {tone === "hero" && <Mesh size={300} opacity={0.3} />}
      {tone === "hero" ? <OnDark>{children}</OnDark> : children}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [{ opacity: pressed ? 0.86 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      {body}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: { backgroundColor: color.surface, borderRadius: radius.xl, overflow: "hidden" },
  glass: { backgroundColor: color.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: color.glassEdge, shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  hero: { backgroundColor: onDark.bg, borderWidth: StyleSheet.hairlineWidth, borderColor: isLight ? "transparent" : "rgba(255,255,255,0.09)" },
});
