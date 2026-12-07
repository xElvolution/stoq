import Svg, { Line, Polygon, Polyline, Rect } from "react-native-svg";
/** Retired: the mesh (./Mesh) replaced these bands everywhere. Kept unexported for reference only. */
const strata = { left: ["#3a1f6e", "#5b2fa8", "#9945FF"], right: ["#2f1a57", "#4a2a86", "#b892f0"], edge: "#C9A2FF" } as const;

/**
 * Strata: order book depth drawn as terraced purple bands, bids stepping down from the left and
 * asks stepping back up on the right. A brand motif only; it never carries market numbers.
 * Same geometry as the web StrataDepth.
 */
const STEPS = 9;
function side(level: number, left: boolean, w: number, h: number) {
  const half = w / 2 - 6;
  const sw = half / STEPS;
  const pts: string[] = [];
  for (let i = 0; i < STEPS; i++) {
    const k = left ? STEPS - i : i + 1;
    const y = h - h * (0.16 + 0.084 * k) * (0.5 + level * 0.25);
    const x0 = left ? i * sw : w / 2 + 6 + i * sw;
    pts.push(`${x0.toFixed(1)},${y.toFixed(1)} ${(x0 + sw).toFixed(1)},${y.toFixed(1)}`);
  }
  const start = left ? `0,${h}` : `${(w / 2 + 6).toFixed(1)},${h}`;
  const end = left ? `${(w / 2 - 6).toFixed(1)},${h}` : `${w},${h}`;
  return { fill: `${start} ${pts.join(" ")} ${end}`, edge: pts.join(" ") };
}

export interface StrataBandsProps {
  /** Rendered height in px. Width always fills the parent. */
  height?: number;
  /** Draw the centre spread line. */
  spread?: boolean;
  /** 0..1 overall opacity, for use behind content. */
  opacity?: number;
}

export function StrataBands({ height = 96, spread = true, opacity = 1 }: StrataBandsProps) {
  const w = 360, h = 120;
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" opacity={opacity} pointerEvents="none">
      {[2, 1, 0].map((lv, idx) =>
        [true, false].map((left) => {
          const s = side(lv, left, w, h);
          const tone = (left ? strata.left : strata.right)[idx];
          return [
            <Polygon key={`p${idx}${left}`} points={s.fill} fill={tone} fillOpacity={idx === 2 ? 0.92 : 0.85} />,
            idx === 0 ? <Polyline key={`l${idx}${left}`} points={s.edge} fill="none" stroke={strata.edge} strokeOpacity={0.7} strokeWidth={1.2} /> : null,
          ];
        }),
      )}
      {spread && <Line x1={w / 2} y1={6} x2={w / 2} y2={h} stroke={strata.edge} strokeOpacity={0.45} strokeWidth={1} />}
    </Svg>
  );
}

/** Three stacked pills: the small Strata motif for empty states and badges. */
export function StrataMotif({ size = 84 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 84 52" fill="none">
      <Rect x={27} y={3} width={30} height={11} rx={5.5} fill="rgba(153,69,255,0.22)" stroke="#B57CFF" strokeWidth={1.8} />
      <Rect x={17} y={20} width={50} height={11} rx={5.5} stroke="#C9A2FF" strokeOpacity={0.55} strokeWidth={1.6} />
      <Rect x={5} y={37} width={74} height={11} rx={5.5} stroke="#C9A2FF" strokeOpacity={0.35} strokeWidth={1.6} />
    </Svg>
  );
}
