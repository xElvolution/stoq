import { Pressable, ScrollView, StyleSheet } from "react-native";
import { tap } from "./haptics";
import { Txt } from "./Text";
import { color, radius } from "./theme";

export interface PillsProps<K extends string> {
  items: readonly (readonly [K, string])[];
  value: K;
  onChange: (k: K) => void;
  /** "solid": selected pill is light ink on dark (black/grey pill tabs). "segment": equal width track. */
  kind?: "solid" | "segment";
}

/** Horizontal pill tabs. Scrolls when it overflows. */
export function Pills<K extends string>({ items, value, onChange, kind = "solid" }: PillsProps<K>) {
  if (kind === "segment") {
    return (
      <ScrollView horizontal scrollEnabled={false} contentContainerStyle={[s.track, { flexGrow: 1 }]}>
        {items.map(([k, l]) => (
          <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: value === k }} onPress={() => { tap(); onChange(k); }} style={[s.seg, value === k && s.segOn]}>
            <Txt v="title" c={value === k ? color.ink : color.dim} style={{ fontSize: 14 }} numberOfLines={1}>{l}</Txt>
          </Pressable>
        ))}
      </ScrollView>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
      {items.map(([k, l]) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: value === k }} onPress={() => { tap(); onChange(k); }} style={[s.pill, value === k && s.pillOn]}>
          <Txt v="title" c={value === k ? color.bg : color.dim} style={{ fontSize: 13 }} numberOfLines={1}>{l}</Txt>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  pill: { height: 32, paddingHorizontal: 14, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  pillOn: { backgroundColor: color.ink },
  track: { backgroundColor: color.surface, borderRadius: radius.pill, padding: 4, gap: 4 },
  seg: { flex: 1, height: 36, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  segOn: { backgroundColor: color.surface3 },
});
