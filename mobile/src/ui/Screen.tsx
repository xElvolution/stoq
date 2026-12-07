import { router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tap } from "./haptics";
import { Icon } from "./Icon";
import { Txt } from "./Text";
import { color, isLight, space } from "./theme";

export interface ScreenProps {
  children: React.ReactNode;
  /** Large title at the top. Omit for screens that open with a hero. */
  title?: string;
  /** Show a back chevron (stack screens). Tab roots leave this off. */
  back?: boolean;
  /** Right side of the header row (icon buttons). */
  right?: React.ReactNode;
  /** Pull to refresh handler. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Set false for screens that manage their own scrolling (lists, charts). */
  scroll?: boolean;
  /** Sticky footer above the home indicator, e.g. a Trade button. */
  footer?: React.ReactNode;
  /** Tab root: leaves room for the floating tab bar. */
  tab?: boolean;
}

/** Page frame: safe areas, header, scroll, max content width 1100 on wide screens. */
export function Screen({ children, title, back, right, onRefresh, refreshing = false, scroll = true, footer, tab }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const header = (title || back || right) ? (
    <View style={s.head}>
      {back && (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => { tap(); router.canGoBack() ? router.back() : router.replace("/"); }} style={s.iconBtn}>
          <Icon name="back" size={22} />
        </Pressable>
      )}
      {!!title && <Txt v={back ? "h2" : "h1"} style={{ flex: 1 }} numberOfLines={1}>{title}</Txt>}
      {!title && <View style={{ flex: 1 }} />}
      {right}
    </View>
  ) : null;
  const body = (
    <View style={s.inner}>
      {header}
      <View style={{ gap: space.xxl }}>{children}</View>
    </View>
  );
  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: (footer ? 96 : 32) + (tab ? 84 : 0) + insets.bottom }}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.accent2} colors={[color.accent]} /> : undefined}
          showsVerticalScrollIndicator={false}
        >
          {body}
        </ScrollView>
      ) : body}
      {footer && <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>{footer}</View>}
    </View>
  );
}

/** Round icon button for header right slots. */
export function HeaderButton({ icon, label, onPress }: { icon: React.ComponentProps<typeof Icon>["name"]; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={() => { tap(); onPress(); }} style={s.iconBtn}>
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

/** Section title with an optional "See all" link. */
export function SectionHeader({ title, link, onLink }: { title: string; link?: string; onLink?: () => void }) {
  return (
    <View style={s.sec}>
      <Txt v="h2">{title}</Txt>
      {link && onLink ? (
        <Pressable hitSlop={8} onPress={() => { tap(); onLink(); }}><Txt v="sub" c={color.accent2}>{link}</Txt></Pressable>
      ) : null}
    </View>
  );
}

/** Section wrapper: header plus body with consistent spacing. */
export function Section({ title, link, onLink, children }: { title?: string; link?: string; onLink?: () => void; children: React.ReactNode }) {
  return <View style={{ gap: space.md }}>{title ? <SectionHeader title={title} link={link} onLink={onLink} /> : null}{children}</View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg },
  inner: { width: "100%", maxWidth: 1100, alignSelf: "center", paddingHorizontal: space.page },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 52, marginBottom: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: color.tint },
  sec: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.page, paddingTop: space.md, backgroundColor: isLight ? "rgba(255,255,255,0.94)" : "rgba(0,0,0,0.94)", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line2 },
});
