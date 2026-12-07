import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View, type DimensionValue } from "react-native";
import { Button } from "./Button";
import { Card } from "./Card";
import { MeshMark } from "./Mesh";
import { usePalette } from "./OnDark";
import { Txt } from "./Text";
import { color, space } from "./theme";

/** Pulsing placeholder bar. */
export function Skeleton({ w = "100%", h = 16, r = 8 }: { w?: DimensionValue; h?: number; r?: number }) {
  const pal = usePalette();
  const o = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(o, { toValue: 0.5, duration: 700, useNativeDriver: true })]));
    a.start();
    return () => a.stop();
  }, [o]);
  return <Animated.View style={{ width: w, height: h, borderRadius: r, backgroundColor: pal.surface3, opacity: o }} />;
}

/** Skeleton list of n rows inside a card. */
export function SkeletonRows({ n = 4 }: { n?: number }) {
  return (
    <Card pad={0}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg }}>
          <Skeleton w={34} h={34} r={17} />
          <View style={{ flex: 1, gap: 6 }}><Skeleton w="50%" h={14} /><Skeleton w="30%" h={11} /></View>
          <Skeleton w={64} h={14} />
        </View>
      ))}
    </Card>
  );
}

/** Empty state with the moving mesh, a plain line and one action. */
export function EmptyState({ title, body, action, onAction }: { title: string; body?: string; action?: string; onAction?: () => void }) {
  return (
    <Card style={{ alignItems: "center", paddingVertical: space.xxl, gap: space.md }}>
      <MeshMark size={96} />
      <Txt v="title" align="center">{title}</Txt>
      {!!body && <Txt v="sub" align="center" style={{ maxWidth: 300 }}>{body}</Txt>}
      {action && onAction ? <Button label={action} onPress={onAction} kind="secondary" /> : null}
    </Card>
  );
}

/**
 * Inline notice. Use tone "error" with a friendly line only: raw upstream errors are masked by the API
 * client and must never be rendered. Use tone "info" for labels like "Devnet data".
 */
export function Notice({ text, tone = "info", action, onAction }: { text: string; tone?: "info" | "warn" | "error"; action?: string; onAction?: () => void }) {
  const c = tone === "error" ? color.down : tone === "warn" ? color.warn : color.accent2;
  return (
    <View style={[s.n, { borderColor: c + "55", backgroundColor: c + "14" }]}>
      <Txt v="sub" c={tone === "info" ? color.ink : c} style={{ flex: 1 }}>{text}</Txt>
      {action && onAction ? <Button label={action} kind="ghost" onPress={onAction} /> : null}
    </View>
  );
}

/** Label and value pair for stat rows inside cards. */
export function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <View style={s.stat}>
      <Txt v="sub">{label}</Txt>
      <Txt v="fig" c={tone === "up" ? color.up : tone === "down" ? color.down : color.ink}>{value}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  n: { flexDirection: "row", alignItems: "center", gap: space.sm, borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md, paddingVertical: 10 },
  stat: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
});
