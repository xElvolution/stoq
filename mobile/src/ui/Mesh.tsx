import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, View, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";

function gcd(a: number, b: number): number { return b ? gcd(b, a % b) : a; }
function rosette(c: number, R: number, r: number, d: number, steps = 700) {
  let p = "";
  const k = (R - r) / r;
  const turns = r / gcd(Math.round(R), Math.round(r));
  const total = Math.PI * 2 * turns;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * total;
    const x = c + (R - r) * Math.cos(t) + d * Math.cos(k * t);
    const y = c + (R - r) * Math.sin(t) - d * Math.sin(k * t);
    p += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return p;
}

export interface MeshProps {
  size?: number;
  opacity?: number;
  color?: string;
  /** Diameter of the dark core as a share of size. 0 for none (use on light surfaces). */
  core?: number;
  coreColor?: string;
  /** Absolute placement. Defaults to the top right corner of the parent. */
  style?: ViewStyle;
}

/**
 * Stoq's mesh, ported from the web NetGrid: hairline hypotrochoid curves, two counter-rotating layers
 * and a slow breath. Always moving; it replaces the old Strata bands everywhere.
 */
export function Mesh({ size = 320, opacity = 0.17, color = "#9945FF", core = 0.42, coreColor = "#0b0b0c", style }: MeshProps) {
  const outer = useMemo(() => [0, 1, 2].map((i) => { const R = 190 - i * 34; return rosette(200, R, Math.round(R / (6 + i * 2)), R * (0.24 + i * 0.03)); }), []);
  const inner = useMemo(() => [0, 1].map((i) => { const R = 150 - i * 30; return rosette(200, R, Math.round(R / (5 + i * 3)), R * (0.3 + i * 0.04)); }), []);
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const spin = Animated.loop(Animated.timing(a, { toValue: 1, duration: 72_000, easing: Easing.linear, useNativeDriver: true }));
    const breathe = Animated.loop(Animated.sequence([
      Animated.timing(b, { toValue: 1, duration: 4400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(b, { toValue: 0, duration: 4400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    spin.start(); breathe.start();
    return () => { spin.stop(); breathe.stop(); };
  }, [a, b]);
  const rotA = a.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const rotB = a.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-225deg"] });
  const scale = b.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] });
  return (
    <View pointerEvents="none" style={[{ position: "absolute", width: size, height: size, right: -size * 0.42, top: -size * 0.4 }, style]}>
      <Animated.View style={{ position: "absolute", width: size, height: size, opacity, transform: [{ rotate: rotA }, { scale }] }}>
        <Svg viewBox="0 0 400 400" width={size} height={size}>{outer.map((d, i) => <Path key={i} d={d} fill="none" stroke={color} strokeWidth={0.55} />)}</Svg>
      </Animated.View>
      <Animated.View style={{ position: "absolute", width: size, height: size, opacity: opacity * 0.7, transform: [{ rotate: rotB }] }}>
        <Svg viewBox="0 0 400 400" width={size} height={size}>{inner.map((d, i) => <Path key={i} d={d} fill="none" stroke={color} strokeWidth={0.45} />)}</Svg>
      </Animated.View>
      {core > 0 && (
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute" }}>
          <Defs>
            <RadialGradient id="meshcore" cx="50" cy="50" r={core * 51} gradientUnits="userSpaceOnUse">
              <Stop offset="0.76" stopColor={coreColor} stopOpacity="1" />
              <Stop offset="1" stopColor={coreColor} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="50" r={core * 51} fill="url(#meshcore)" />
        </Svg>
      )}
    </View>
  );
}

/** The mesh as an inline mark for empty states and feature cards. */
export function MeshMark({ size = 96, opacity = 0.55, color = "#9945FF" }: { size?: number; opacity?: number; color?: string }) {
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      <Mesh size={size} opacity={opacity} color={color} core={0} style={{ left: 0, top: 0, right: undefined }} />
    </View>
  );
}
