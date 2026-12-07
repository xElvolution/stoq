import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { useOnboardingSeen } from "@/lib/session";
import { Icon, OnDark, Txt, color, haptics, onDark, type IconName } from "@/ui";

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: "index", label: "Home", icon: "home" },
  { name: "markets", label: "Markets", icon: "markets" },
  { name: "trade", label: "Trade", icon: "trade" },
  { name: "earn", label: "Earn", icon: "earn" },
  { name: "portfolio", label: "Assets", icon: "wallet" },
];

/** Floating dark pill tab bar with haptics. */
function PillBar({ state, navigation }: { state: { index: number; routes: { key: string; name: string }[] }; navigation: { navigate: (n: string) => void; emit: (e: { type: "tabPress"; target: string; canPreventDefault: true }) => { defaultPrevented: boolean } } }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View pointerEvents="box-none" style={[s.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <OnDark><View style={[s.bar, { width: Math.min(width - 24, 460) }]}>
        {state.routes.map((r, i) => {
          const t = TABS.find((x) => x.name === r.name);
          if (!t) return null;
          const on = state.index === i;
          return (
            <Pressable
              key={r.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.label}
              onPress={() => {
                const e = navigation.emit({ type: "tabPress", target: r.key, canPreventDefault: true });
                if (!on && !e.defaultPrevented) { haptics.tap(); navigation.navigate(r.name); }
              }}
              style={[s.item, on && s.on]}
            >
              <Icon name={t.icon} size={20} c={on ? onDark.accent2 : onDark.dim} />
              <Txt v="caption" c={on ? onDark.ink : onDark.dim} style={{ fontSize: 11 }} numberOfLines={1}>{t.label}</Txt>
            </Pressable>
          );
        })}
      </View></OnDark>
    </View>
  );
}

export default function TabsLayout() {
  const auth = useAuth();
  const seen = useOnboardingSeen();
  if (seen === null || !auth.ready) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  // Onboarding only for signed out visitors who have not passed it yet.
  if (!auth.authenticated && !seen) return <Redirect href="/onboarding" />;
  return (
    <Tabs tabBar={(p) => <PillBar {...(p as unknown as Parameters<typeof PillBar>[0])} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.bg } }}>
      {TABS.map((t) => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />)}
    </Tabs>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center" },
  bar: { flexDirection: "row", backgroundColor: onDark.nav, borderRadius: 999, padding: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255,255,255,0.08)", shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  item: { flex: 1, height: 52, borderRadius: 999, alignItems: "center", justifyContent: "center", gap: 2 },
  on: { backgroundColor: onDark.surface3 },
});
