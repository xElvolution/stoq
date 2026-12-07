import { Pressable, StyleSheet, View } from "react-native";
import { Card } from "./Card";
import { tap } from "./haptics";
import { Logo } from "./Logo";
import { Txt } from "./Text";
import { color, space } from "./theme";

export interface ListRowProps {
  title: string;
  sub?: string;
  /** Token symbol for a logo, or a custom leading node. */
  logo?: string;
  leading?: React.ReactNode;
  /** Right column: main figure and a small hint under it. */
  value?: string;
  hint?: string;
  /** Tints the hint: up is light lilac, down is red. Never green. */
  tone?: "up" | "down" | "dim";
  /** Custom trailing node instead of value/hint (a button, a switch). */
  trailing?: React.ReactNode;
  onPress?: () => void;
  /** Hide the divider (last row in a ListCard does this automatically). */
  last?: boolean;
}

/** Plain list row: logo, two lines, right aligned figure. */
export function ListRow({ title, sub, logo, leading, value, hint, tone, trailing, onPress, last }: ListRowProps) {
  const hc = tone === "up" ? color.up : tone === "down" ? color.down : color.dim;
  const inner = (
    <View style={[s.row, !last && s.div]}>
      {leading ?? (logo ? <Logo symbol={logo} size={34} /> : null)}
      <View style={s.mid}>
        <Txt v="title" numberOfLines={1}>{title}</Txt>
        {!!sub && <Txt v="sub" numberOfLines={1}>{sub}</Txt>}
      </View>
      {trailing ?? (
        (value || hint) ? (
          <View style={s.right}>
            {!!value && <Txt v="fig" numberOfLines={1}>{value}</Txt>}
            {!!hint && <Txt v="caption" c={hc} numberOfLines={1}>{hint}</Txt>}
          </View>
        ) : null
      )}
    </View>
  );
  if (!onPress) return inner;
  return <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ backgroundColor: pressed ? color.press : "transparent" })}>{inner}</Pressable>;
}

/** Groups ListRows on one flat surface; marks the last row so it has no divider. */
export function ListCard({ children }: { children: React.ReactNode }) {
  const kids = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean) as React.ReactElement<ListRowProps>[];
  return (
    <Card pad={0}>
      {kids.map((k, i) => (i === kids.length - 1 && k && typeof k === "object" && "props" in k ? { ...k, props: { ...k.props, last: true } } : k))}
    </Card>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: 12, minHeight: 60 },
  div: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line2 },
  mid: { flex: 1, minWidth: 0 },
  right: { alignItems: "flex-end", maxWidth: "45%" },
});
