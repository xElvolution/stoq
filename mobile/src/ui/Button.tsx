import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { press } from "./haptics";
import { Txt } from "./Text";
import { usePalette } from "./OnDark";
import { radius } from "./theme";

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  /** primary: purple fill. secondary: glass. ghost: text only. danger: red outline. */
  kind?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "lg";
  busy?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  /** Stretch to the parent width (default for lg). */
  block?: boolean;
}

/** Pill button with haptics. Labels never wrap: keep them short. */
export function Button({ label, onPress, kind = "primary", size = "md", busy, disabled, icon, block }: ButtonProps) {
  const h = size === "lg" ? 52 : 42;
  const color = usePalette();
  const bg = kind === "primary" ? color.accent : kind === "secondary" ? color.tint : "transparent";
  const fg = kind === "primary" ? color.accentInk : kind === "danger" ? color.down : color.ink;
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={() => { press(); onPress?.(); }}
      style={({ pressed }) => [s.b, { height: h, backgroundColor: bg, opacity: off ? 0.5 : pressed ? 0.85 : 1, alignSelf: block ?? size === "lg" ? "stretch" : "auto", flexGrow: block ? 1 : 0 }, kind === "danger" && s.danger, kind === "secondary" && { borderWidth: StyleSheet.hairlineWidth, borderColor: color.glassEdge }]}
    >
      {busy ? <ActivityIndicator color={fg} /> : (
        <View style={s.row}>
          {icon}
          <Txt v="title" c={fg} numberOfLines={1} style={{ fontSize: size === "lg" ? 16 : 15 }}>{label}</Txt>
        </View>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  b: { borderRadius: radius.pill, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  danger: { borderWidth: 1, borderColor: "rgba(255,90,110,0.5)" },
});
