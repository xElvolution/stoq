import Svg, { Path } from "react-native-svg";
import { toOnDark, useOnDark } from "./OnDark";
import { color, isLight, onDark } from "./theme";

/** Stroke glyphs shared with the web app (24px grid). Add paths here, not inline. */
export const ICONS = {
  home: "M4 11l8-6.5 8 6.5v8.5a1 1 0 0 1-1 1h-4.5v-5.5h-5V20.5H5a1 1 0 0 1-1-1z",
  markets: "M5 19V11M11 19V6M17 19v-5",
  trade: "M7 8h12l-3.5-3.5M17 16H5l3.5 3.5",
  predict: "M12 4a8 8 0 1 0 8 8M12 8v4l2.5 2.5M18 3v4M16 5h4",
  wallet: "M4 8a2 2 0 0 1 2-2h12v3M4 8v10a2 2 0 0 0 2 2h14V10H6a2 2 0 0 1-2-2zM16.5 15h.01",
  earn: "M12 3v18M7 8h7a3 3 0 0 1 0 6H8",
  search: "M11 18.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM20.5 20.5l-4-4",
  back: "M15 5l-7 7 7 7",
  chevron: "M9 5l7 7-7 7",
  close: "M6 6l12 12M18 6L6 18",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5h4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0",
  plus: "M12 5v14M5 12h14",
  split: "M12 4v6M12 10l-6 10M12 10l6 10",
  coupon: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM10 7v10",
  pool: "M3 15c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 19c3 0 3-2 6-2s3 2 6 2 3-2 6-2M8 9a4 4 0 1 1 8 0",
  farm: "M12 21V11M12 11c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2-5-6-5 0 3 2 5 6 5z",
  vault: "M4 5h16v14H4zM12 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 9v1M12 14v1",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  loan: "M4 12h16M4 12l4-4M4 12l4 4M14 6h6v12h-6",
  copy: "M8 8h11v11H8zM5 16V5h11",
  rocket: "M12 3c4 2 6 6 6 10l-3 3H9l-3-3c0-4 2-8 6-10zM9 16l-2 5M15 16l2 5M12 10h.01",
  shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
  bolt: "M13 3L5 13h6l-1 8 8-10h-6z",
  gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3-2-5 1",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.4-.9a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.2-.8.2-1.2z",
  chart: "M4 19h16M6 15l4-4 3 3 5-6",
  calendar: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4",
  star: "M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z",
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, c, w = 1.8 }: { name: IconName; size?: number; c?: string; w?: number }) {
  const od = useOnDark() && isLight;
  c = c ? (od ? toOnDark(c) : c) : od ? onDark.ink : color.ink;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name]} />
    </Svg>
  );
}
