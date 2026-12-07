import { Image } from "expo-image";
import { View } from "react-native";
import { TOKEN_LOGOS } from "@/lib/token-logos";
import { Txt } from "./Text";
import { color } from "./theme";

/** Token or stock logo by Stoq symbol (SPYx, SOL, JUP). Falls back to a lettered disc. */
export function Logo({ symbol, size = 32 }: { symbol: string; size?: number }) {
  const src = TOKEN_LOGOS[symbol] ?? TOKEN_LOGOS[symbol.replace(/x$/, "")];
  if (src) return <Image source={src} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color.surface3 }} contentFit="cover" accessibilityLabel={symbol} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color.surface3, alignItems: "center", justifyContent: "center" }}>
      <Txt v="caption" c={color.ink} style={{ fontSize: size * 0.4, lineHeight: size * 0.5 }}>{symbol.slice(0, 1)}</Txt>
    </View>
  );
}
