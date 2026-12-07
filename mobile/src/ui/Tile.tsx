import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Card } from "./Card";
import { Txt } from "./Text";
import { color, space, WIDE } from "./theme";

export interface TileProps {
  title: string;
  /** One line of plain copy about what it does. */
  sub?: string;
  /** Optional live figure (e.g. "8.4% a year"). Never a made up number. */
  metric?: string;
  metricLabel?: string;
  /** Leading glyph node (an Icon or Logo). */
  icon?: React.ReactNode;
  onPress?: () => void;
  /** Small chip on the right of the title row, e.g. "Devnet". */
  badge?: string;
}

/** Feature tile. Fits its content; no empty art circles. */
export function Tile({ title, sub, metric, metricLabel, icon, onPress, badge }: TileProps) {
  return (
    <Card tone="glass" onPress={onPress} accessibilityLabel={title} style={{ flex: 1 }}>
      <View style={s.top}>
        {icon ? <View style={s.icon}>{icon}</View> : null}
        <Txt v="title" style={{ flex: 1 }} numberOfLines={2}>{title}</Txt>
        {badge ? <View style={s.badge}><Txt v="caption" c={color.accent2}>{badge}</Txt></View> : null}
      </View>
      {!!sub && <Txt v="sub" style={{ marginTop: space.sm }} numberOfLines={3}>{sub}</Txt>}
      {!!metric && (
        <View style={{ marginTop: space.md }}>
          <Txt v="h2">{metric}</Txt>
          {!!metricLabel && <Txt v="caption">{metricLabel}</Txt>}
        </View>
      )}
    </Card>
  );
}

/**
 * Grid for Tiles: one column on phones, two on large phones in landscape, three per row from 768px
 * (tablets and the web build). Pads the last row with spacers so tiles keep equal widths.
 */
export function TileGrid({ children, min }: { children: React.ReactNode; min?: number }) {
  const { width } = useWindowDimensions();
  const cols = min ?? (width >= WIDE ? 3 : width >= 560 ? 2 : 1);
  const kids = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < kids.length; i += cols) rows.push(kids.slice(i, i + cols));
  return (
    <View style={{ gap: space.md }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: "row", gap: space.md, alignItems: "stretch" }}>
          {r.map((k, j) => <View key={j} style={{ flex: 1, minWidth: 0 }}>{k}</View>)}
          {Array.from({ length: cols - r.length }, (_, j) => <View key={`f${j}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: color.tint, alignItems: "center", justifyContent: "center" },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: "rgba(153,69,255,0.14)" },
});
