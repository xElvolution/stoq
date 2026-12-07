import { Image } from "expo-image";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSignIn } from "@/features/auth/SignInSheet";
import { markOnboardingSeen } from "@/lib/session";
import { fmtPrice, pctSigned, useUniverse } from "@/lib/universe";
import { Button, Card, Icon, Logo, Mesh, Txt, color, haptics, isLight, space } from "@/ui";

const COPY = [
  { chip: null, h: "Stocks and crypto,\nin one place.", p: "Hold Apple, the S&P 500 or SOL side by side. One USDC balance pays for all of it." },
  { chip: "Dividends", h: "Get paid\njust for holding.", p: "Many stocks share their profits. Stoq shows every payout date and pays yours in USDC." },
  { chip: "Trade", h: "Trade any hour,\nfrom one balance.", p: "Buy spot, open perps, strip a stock's dividends or predict the next payout. Markets stay open 24/7 on Solana." },
] as const;

function PriceCard({ symbol, name, tilt }: { symbol: string; name: string; tilt: number }) {
  const { assets } = useUniverse();
  const a = assets.find((x) => x.symbol === symbol);
  return (
    <Card tone="glass" style={{ width: 160, transform: [{ rotate: `${tilt}deg` }] }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Logo symbol={symbol} size={28} /><Txt v="title">{name}</Txt></View>
      <Txt v="h2" style={{ marginTop: 10 }}>{fmtPrice(a?.price) || a?.ticker || symbol}</Txt>
      {a?.change24h != null ? <Txt v="caption" c={a.change24h >= 0 ? color.up : color.down}>{pctSigned(a.change24h)}</Txt> : <Txt v="caption">Live price</Txt>}
    </Card>
  );
}

function Visual({ n }: { n: number }) {
  if (n === 0) return (
    <View style={s.vis}>
      <View pointerEvents="none" style={s.ring}><Mesh size={300} opacity={isLight ? 0.42 : 0.5} core={0} style={{ left: 0, top: 0, right: undefined }} /></View>
      <View style={s.orb}><Image source={require("../../assets/images/stoq-mark.png")} style={{ width: 84, height: 84 }} contentFit="contain" accessibilityLabel="Stoq" /></View>
      <View style={{ position: "absolute", left: 0, top: 10 }}><PriceCard symbol="AAPLx" name="Apple" tilt={-6} /></View>
      <View style={{ position: "absolute", right: 0, bottom: 10 }}><PriceCard symbol="SOL" name="Solana" tilt={5} /></View>
    </View>
  );
  if (n === 1) return (
    <View style={[s.vis, { justifyContent: "center" }]}>
      <Card tone="hero" pad={20} style={{ width: "100%" }}>
        <Txt v="sub">Dividend income</Txt>
        <Txt v="h1" style={{ marginTop: 6 }}>Paid in USDC</Txt>
        <Txt v="sub" style={{ marginTop: 6, marginBottom: 50 }}>SPY, QQQ, Apple and more pay out on their own schedule. Stoq tracks every date.</Txt>
      </Card>
    </View>
  );
  return (
    <View style={[s.vis, { justifyContent: "center", gap: space.md }]}>
      {(["Coupons", "Splits", "Perps"] as const).map((t, i) => (
        <Card key={t} tone="glass" style={{ width: "100%" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <View style={s.ico}><Icon name={i === 0 ? "coupon" : i === 1 ? "split" : "chart"} c={color.accent2} /></View>
            <View style={{ flex: 1 }}><Txt v="title">{t}</Txt><Txt v="sub">{i === 0 ? "Sell or buy a stock's next dividends" : i === 1 ? "Split a stock into price and income" : "Long or short with leverage"}</Txt></View>
          </View>
        </Card>
      ))}
    </View>
  );
}

export default function Onboarding() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { openSignIn } = useSignIn();
  const ref = useRef<{ scrollTo: (o: { x: number; animated: boolean }) => void } | null>(null);
  const [n, setN] = useState(0);
  const w = Math.min(width, 520);
  const finish = async (signIn: boolean) => { await markOnboardingSeen(); router.replace("/"); if (signIn) setTimeout(openSignIn, 350); };
  const go = (k: number) => { haptics.tap(); ref.current?.scrollTo({ x: k * w, animated: true }); setN(k); };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const k = Math.round(e.nativeEvent.contentOffset.x / w); if (k !== n) setN(k); };
  return (
    <View style={[s.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 20) }]}>
      <View style={[s.top, { width: w }]}>
        <Txt v="h2">Stoq</Txt>
        <Pressable hitSlop={10} onPress={() => finish(false)}><Txt v="sub" c={color.dim}>Skip</Txt></Pressable>
      </View>
      <ScrollView ref={ref as never} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} onScroll={onScroll} scrollEventThrottle={32} style={{ width: w, flexGrow: 1 }}>
        {COPY.map((c, i) => (
          <View key={i} style={{ width: w, paddingHorizontal: 24, justifyContent: "flex-end", gap: space.md }}>
            <Visual n={i} />
            <View style={{ minHeight: 32, justifyContent: "center" }}>{c.chip ? <View style={s.chip}><Txt v="title" c={color.accent2} style={{ fontSize: 13 }}>{c.chip}</Txt></View> : null}</View>
            <Txt v="hero" style={{ fontSize: 36, lineHeight: 39 }}>{c.h}</Txt>
            <Txt v="body" c={color.dim} style={{ fontSize: 16, lineHeight: 23, maxWidth: 340 }}>{c.p}</Txt>
          </View>
        ))}
      </ScrollView>
      <View style={{ width: w, paddingHorizontal: 20, gap: space.lg, marginTop: space.xl }}>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {[0, 1, 2].map((k) => <Pressable key={k} accessibilityLabel={`Step ${k + 1}`} onPress={() => go(k)} style={{ height: 7, width: k === n ? 22 : 7, borderRadius: 4, backgroundColor: k === n ? color.accent : color.line2 }} />)}
        </View>
        <Button size="lg" label={n === 2 ? "Get started" : "Continue"} onPress={() => (n < 2 ? go(n + 1) : finish(true))} />
        <Pressable onPress={() => finish(true)} style={{ alignSelf: "center" }}><Txt v="sub">Already have an account? <Txt v="sub" c={color.ink} style={{ fontFamily: "Figtree_700Bold" }}>Log in</Txt></Txt></Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg, alignItems: "center" },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 24, height: 44 },
  vis: { height: 330, width: "100%", marginBottom: space.md },
  ring: { position: "absolute", alignSelf: "center", top: 14, width: 300, height: 300 },
  orb: { position: "absolute", alignSelf: "center", top: 100, width: 128, height: 128, borderRadius: 64, backgroundColor: "#0d0d0e", alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", shadowColor: "#000", shadowOpacity: isLight ? 0.18 : 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
  chip: { alignSelf: "flex-start", paddingHorizontal: 12, height: 32, justifyContent: "center", borderRadius: 999, backgroundColor: color.tint },
  ico: { width: 40, height: 40, borderRadius: 12, backgroundColor: color.tint, alignItems: "center", justifyContent: "center" },
});
