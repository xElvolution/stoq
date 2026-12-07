import { Text as RNText, type TextProps, type TextStyle } from "react-native";
import { toOnDark, useOnDark } from "./OnDark";
import { isLight, onDark, type, type TypeVariant } from "./theme";

export interface TxtProps extends TextProps {
  /** Type scale entry. Defaults to body. */
  v?: TypeVariant;
  /** Override color (always a visible token). */
  c?: string;
  /** Text alignment shortcut. */
  align?: TextStyle["textAlign"];
}

/** The only text primitive. Uppercase is never applied; pass sentence case copy. */
export function Txt({ v = "body", c, align, style, ...rest }: TxtProps) {
  const od = useOnDark() && isLight;
  const base = od ? { ...type[v], color: v === "sub" ? onDark.dim : v === "caption" ? onDark.faint : onDark.ink } : type[v];
  const fg = c ? (od ? toOnDark(c) : c) : null;
  return <RNText maxFontSizeMultiplier={1.4} {...rest} style={[base, fg ? { color: fg } : null, align ? { textAlign: align } : null, style]} />;
}
