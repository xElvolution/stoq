import { router, type Href } from "expo-router";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Icon, Txt, color, haptics, space, type IconName } from "@/ui";

export interface QuickItem { href: Href; title: string; icon: IconName; badge?: "Hot" | "New" }

/** Bybit style icon grid for every feature, same order as the web QuickActions. */
export const QUICK: QuickItem[] = [
  { href: "/autopilot", title: "Autopilot", icon: "earn" },
  { href: "/floor", title: "Floor", icon: "shield", badge: "Hot" },
  { href: "/leverage", title: "Leverage", icon: "bolt", badge: "New" },
  { href: "/preipo", title: "Pre-IPO", icon: "rocket" },
  { href: "/predictions", title: "Predict", icon: "predict" },
  { href: "/pools", title: "Pools", icon: "pool" },
  { href: "/farms", title: "Farms", icon: "farm" },
  { href: "/vaults", title: "Vaults", icon: "vault" },
  { href: "/borrow", title: "Borrow", icon: "loan" },
  { href: "/copy", title: "Copy", icon: "copy" },
  { href: "/strips", title: "Strips", icon: "split" },
  { href: "/products", title: "More", icon: "plus" },
];

export function QuickGrid({ items = QUICK }: { items?: QuickItem[] }) {
  const { width } = useWindowDimensions();
  const cols = width >= 768 ? 6 : 4;
  const rows: QuickItem[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return (
    <View style={{ gap: space.lg }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: "row" }}>
          {r.map((it) => (
            <Pressable key={it.title} accessibilityRole="button" accessibilityLabel={it.title} onPress={() => { haptics.tap(); router.push(it.href); }} style={({ pressed }) => [s.item, { opacity: pressed ? 0.7 : 1 }]}>
              <View style={s.ico}>
                <Icon name={it.icon} size={22} c={color.accent2} />
                {it.badge ? <View style={s.badge}><Txt v="caption" c={color.accentInk} style={{ fontSize: 9, lineHeight: 12, fontFamily: "Figtree_700Bold" }}>{it.badge}</Txt></View> : null}
              </View>
              <Txt v="caption" c={color.ink} style={{ fontSize: 12 }} numberOfLines={1}>{it.title}</Txt>
            </Pressable>
          ))}
          {Array.from({ length: cols - r.length }, (_, j) => <View key={j} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  item: { flex: 1, alignItems: "center", gap: 6 },
  ico: { width: 52, height: 52, borderRadius: 18, backgroundColor: color.surface, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth, borderColor: color.line2 },
  badge: { position: "absolute", top: -6, right: -10, backgroundColor: color.accent, borderRadius: 999, paddingHorizontal: 5, paddingVertical: 1 },
});
