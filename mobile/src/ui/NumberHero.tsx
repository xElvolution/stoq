import { View } from "react-native";
import { Card } from "./Card";
import { Txt } from "./Text";
import { usePalette } from "./OnDark";
import { onDark, space } from "./theme";

export interface NumberHeroProps {
  /** Small label above the number, sentence case. */
  label: string;
  /** The one big number. Pass "" while loading to show a skeleton bar. */
  value: string;
  /** Line under the number, e.g. "+$12.40 today" or a source note. */
  delta?: string;
  deltaTone?: "up" | "down" | "dim";
  /** Optional right side of the label row (a source chip, an eye toggle). */
  aside?: React.ReactNode;
  /** Action row under the number (Buttons). */
  actions?: React.ReactNode;
  /** Draw the charcoal hero card with the moving mesh. Defaults true. */
  card?: boolean;
}

/** One charcoal hero per screen with a single big number. */
export function NumberHero({ label, value, delta, deltaTone = "dim", aside, actions, card = true }: NumberHeroProps) {
  const page = usePalette();
  const color = card ? onDark : page;
  const dc = deltaTone === "up" ? color.up : deltaTone === "down" ? color.down : color.dim;
  const body = (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Txt v="sub">{label}</Txt>
        {aside}
      </View>
      {value ? (
        <Txt v="hero" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
      ) : (
        <View style={{ height: 44, width: "60%", borderRadius: 10, backgroundColor: color.surface3 }} />
      )}
      {!!delta && <Txt v="sub" c={dc}>{delta}</Txt>}
      {actions && <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>{actions}</View>}
    </View>
  );
  return card ? <Card tone="hero" pad={20}>{body}</Card> : body;
}
