import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSignIn } from "@/features/auth/SignInSheet";
import { QuickGrid } from "@/features/home/QuickGrid";
import { useAuth } from "@/lib/auth";
import { useDevnetBalances } from "@/lib/chain/balances";
import { untilText } from "@/lib/dividends";
import { short } from "@/lib/format";
import { compactUsd, fmtPrice, pctSigned, upcoming, useMarketStats, useUniverse } from "@/lib/universe";
import { Button, Card, EmptyState, HeaderButton, ListCard, ListRow, Logo, Mesh, Notice, OnDark, Pills, Section, Screen, SkeletonRows, Skeleton, Tile, TileGrid, Icon, Txt, color, isLight, onDark, space } from "@/ui";

type Tab = "hot" | "div" | "stocks" | "crypto" | "new";
const TABS = [["hot", "Hot"], ["div", "Dividends"], ["stocks", "Stocks"], ["crypto", "Crypto"], ["new", "New"]] as const;
const age = (ms: number) => { const d = Math.max(0, (Date.now() - ms) / 86_400_000); return d < 1 ? "Listed today" : d < 30 ? `Listed ${Math.floor(d)}d ago` : d < 365 ? `Listed ${Math.floor(d / 30)}mo ago` : `Listed ${Math.floor(d / 365)}y ago`; };

function Header() {
  const auth = useAuth();
  const { openSignIn } = useSignIn();
  return (
    <View style={s.head}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
        <Image source={require("../../../assets/images/stoq-mark.png")} style={{ width: 30, height: 30 }} contentFit="contain" accessibilityLabel="Stoq" />
        <Txt v="h2" style={{ fontSize: 22 }}>Stoq</Txt>
      </View>
      <HeaderButton icon="search" label="Search markets" onPress={() => router.push("/markets")} />
      <HeaderButton icon="bell" label="Alerts" onPress={() => router.push("/alerts")} />
      <HeaderButton icon="user" label={auth.authenticated ? "Profile" : "Sign in"} onPress={() => (auth.authenticated ? router.push("/settings") : openSignIn())} />
    </View>
  );
}

/** Home ticket (web: v3/Hero HeroTicket). Charcoal in both themes, mesh in the corner, notches on the perforation. */
function Ticket({ children, stub }: { children: React.ReactNode; stub: React.ReactNode }) {
  return (
    <View style={s.ticket}>
      <LinearGradient pointerEvents="none" colors={["#2a2a2b", "#161617", "#0d0d0e"]} locations={[0, 0.46, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Mesh size={320} opacity={0.3} />
      <OnDark>
        <View style={{ padding: 20, paddingBottom: 16, gap: space.sm }}>{children}</View>
        <View style={s.perfRow}>
          <View style={[s.notch, { left: -15 }]} />
          <View style={s.perf} />
          <View style={[s.notch, { right: -15 }]} />
        </View>
        <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 20, gap: 10 }}>{stub}</View>
      </OnDark>
    </View>
  );
}

function NextDividend() {
  const { assets } = useUniverse();
  const next = upcoming(assets)[0];
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Icon name="calendar" size={15} c={onDark.dim} />
        <Txt v="sub" c={onDark.dim}>Next dividend</Txt>
      </View>
      {next ? (
        <Pressable accessibilityRole="button" onPress={() => router.push("/dividends")} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Logo symbol={next.a.symbol} size={22} />
            <Txt v="title" c={onDark.ink}>{next.a.ticker}</Txt>
            {next.next.kind === "estimated" ? <View style={s.est}><Txt v="caption" c={onDark.dim} style={{ fontSize: 10 }}>Est.</Txt></View> : null}
          </View>
          <Txt v="h1" c={onDark.accent2} style={{ fontSize: 26, lineHeight: 30 }} numberOfLines={1}>{untilText(next.next.at)}</Txt>
        </Pressable>
      ) : <Skeleton w={160} h={26} />}
    </>
  );
}

function Hero() {
  const auth = useAuth();
  const { openSignIn } = useSignIn();
  const { assets } = useUniverse();
  const bal = useDevnetBalances(auth.address);
  const top = useMemo(() => [...assets].filter((a) => a.div?.payer).sort((a, b) => b.div!.yield - a.div!.yield)[0], [assets]);
  if (auth.authenticated) {
    return (
      <Ticket stub={<NextDividend />}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Txt v="sub" c={onDark.dim}>Cash balance</Txt>
          <View style={s.chip}><Txt v="caption" c={onDark.accent2}>Devnet</Txt></View>
        </View>
        {bal.usdc == null ? <Skeleton w={190} h={44} /> : <Txt v="hero" c={onDark.ink} numberOfLines={1} adjustsFontSizeToFit>{`$${bal.usdc.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}</Txt>}
        {auth.address ? <Txt v="sub" c={onDark.dim}>USDC on Solana devnet · {short(auth.address)}</Txt> : auth.wallet === "creating" ? <Txt v="sub" c={onDark.dim}>Creating your Solana wallet…</Txt> : null}
        <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
          <Button label="Add funds" onPress={() => router.push("/faucet")} />
          <Button label="Trade" kind="secondary" onPress={() => router.push("/trade")} />
        </View>
      </Ticket>
    );
  }
  return (
    <Ticket stub={<NextDividend />}>
      <Txt v="sub" c={onDark.dim}>Top dividend yield</Txt>
      {top?.div ? (
        <Pressable accessibilityRole="button" onPress={() => router.push(`/asset/${top.symbol}`)} style={{ gap: 8 }}>
          <Txt v="hero" c={onDark.ink} style={{ fontSize: 48, lineHeight: 52 }}>{(top.div.yield * 100).toFixed(2)}<Txt v="h1" c="rgba(255,255,255,0.7)">%</Txt></Txt>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Logo symbol={top.symbol} size={18} />
            <Txt v="sub" c={onDark.ink} style={{ fontFamily: "Figtree_700Bold" }}>{top.ticker}</Txt>
            <Txt v="sub" c={onDark.dim} numberOfLines={1} style={{ flexShrink: 1 }}>trailing 12 months, paid on chain</Txt>
          </View>
        </Pressable>
      ) : <Skeleton w={150} h={48} />}
      <View style={{ marginTop: space.sm }}><Button size="lg" label="Connect wallet" onPress={openSignIn} /></View>
    </Ticket>
  );
}

function Payouts() {
  const { assets, loading } = useUniverse();
  const up = upcoming(assets).slice(0, 8);
  return (
    <Section title="Next payouts" link="See all" onLink={() => router.push("/dividends")}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingRight: space.lg }}>
        {up.length ? up.map((u) => (
          <Card key={u.a.symbol} onPress={() => router.push(`/asset/${u.a.symbol}`)} style={{ width: 168 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Logo symbol={u.a.symbol} size={28} /><Txt v="title">{u.a.ticker}</Txt></View>
            <Txt v="h2" style={{ marginTop: 12 }} numberOfLines={1}>{untilText(u.next.at)}</Txt>
            <Txt v="caption" style={{ marginTop: 4 }}>{(u.d.yield * 100).toFixed(2)}% a year{u.next.kind === "estimated" ? " · Est." : ""}</Txt>
          </Card>
        )) : loading ? [0, 1, 2].map((i) => <Card key={i} style={{ width: 168, gap: 10 }}><Skeleton w={90} h={16} /><Skeleton w={110} h={22} /><Skeleton w={80} h={12} /></Card>) : <Txt v="sub">No payouts are scheduled right now.</Txt>}
      </ScrollView>
    </Section>
  );
}

function MarketsList() {
  const { assets, loading, error } = useUniverse();
  const stats = useMarketStats();
  const [tab, setTab] = useState<Tab>("hot");
  const rows = useMemo(() => {
    const live = assets.filter((a) => a.price != null);
    const vol = (sym: string) => stats[sym]?.vol24 ?? 0;
    switch (tab) {
      case "hot": return [...live].sort((a, b) => vol(b.symbol) - vol(a.symbol) || Math.abs(b.change24h ?? 0) - Math.abs(a.change24h ?? 0)).slice(0, 6);
      case "div": return live.filter((a) => a.div?.payer).sort((a, b) => b.div!.yield - a.div!.yield).slice(0, 6);
      case "stocks": return live.filter((a) => a.kind === "stock").slice(0, 6);
      case "crypto": return live.filter((a) => a.kind === "crypto").slice(0, 6);
      default: return live.filter((a) => stats[a.symbol]?.created != null).sort((a, b) => stats[b.symbol].created! - stats[a.symbol].created!).slice(0, 6);
    }
  }, [assets, tab, stats]);
  return (
    <Section title="Markets" link="See all" onLink={() => router.push("/markets")}>
      <Pills items={TABS} value={tab} onChange={setTab} />
      {error && !assets.length ? <Notice tone="error" text={error} /> : null}
      {loading && !rows.length ? <SkeletonRows n={5} /> : rows.length ? (
        <ListCard>
          {rows.map((a) => {
            const up = (a.change24h ?? 0) >= 0;
            const sub = tab === "hot" && stats[a.symbol]?.vol24 ? `${a.name} · Vol ${compactUsd(stats[a.symbol].vol24)}` : tab === "new" && stats[a.symbol]?.created ? `${a.name} · ${age(stats[a.symbol].created!)}` : tab === "div" && a.div ? `${a.name} · ${(a.div.yield * 100).toFixed(2)}% yield` : a.name;
            return <ListRow key={a.symbol} logo={a.symbol} title={a.ticker} sub={sub} value={fmtPrice(a.price)} hint={a.change24h == null ? (a.kind === "stock" ? "xStock" : undefined) : pctSigned(a.change24h)} tone={a.change24h == null ? "dim" : up ? "up" : "down"} onPress={() => router.push(`/asset/${a.symbol}`)} />;
          })}
        </ListCard>
      ) : <EmptyState title="Nothing here right now" body="Prices refresh every few seconds." />}
    </Section>
  );
}

export default function Home() {
  const { refresh, refreshing } = useUniverse();
  return (
    <Screen tab onRefresh={refresh} refreshing={refreshing}>
      <Header />
      <Hero />
      <QuickGrid />
      <Section title="Earn">
        <TileGrid>
          <Tile icon={<Icon name="earn" c={color.accent2} />} title="Income Autopilot" sub="Pick a monthly income target. Stoq builds and rebalances the dividend basket." onPress={() => router.push("/autopilot")} />
          <Tile icon={<Icon name="shield" c={color.accent2} />} title="Dividend Floor" sub="Lock a minimum payout on a stock and keep the upside." onPress={() => router.push("/floor")} />
          <Tile icon={<Icon name="rocket" c={color.accent2} />} title="Pre-IPO coupons" sub="Claims on private companies before they list." onPress={() => router.push("/preipo")} />
          <Tile icon={<Icon name="star" c={color.accent2} />} title="Stoq Copilot" sub="Ask in plain words, get a plan you can place in one tap." onPress={() => router.push("/copilot")} />
          <Tile icon={<Icon name="pool" c={color.accent2} />} title="Pools and farms" sub="Add liquidity, stake your LP, earn a USDC share of fees." onPress={() => router.push("/pools")} />
          <Tile icon={<Icon name="lock" c={color.accent2} />} title="Fixed yield" sub="Buy a coupon below face value and lock its yield to the payout." onPress={() => router.push("/coupons")} />
        </TileGrid>
      </Section>
      <Section title="Trade">
        <TileGrid>
          <Tile icon={<Icon name="coupon" c={color.accent2} />} title="Coupon strips" sub="Sell a stock's next dividends for cash today, or buy them at a discount." onPress={() => router.push("/strips")} />
          <Tile icon={<Icon name="chart" c={color.accent2} />} title="Strategy blocks" sub="Stack trades into one ready made position." onPress={() => router.push("/strategies")} />
          <Tile icon={<Icon name="loan" c={color.accent2} />} title="Borrow USDC" sub="Borrow against your coupons, priced live from Pyth." onPress={() => router.push("/borrow")} />
        </TileGrid>
      </Section>
      <Payouts />
      <MarketsList />
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 52 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: "rgba(153,69,255,0.18)" },
  ticket: { borderRadius: 28, overflow: "hidden", backgroundColor: onDark.bg, borderWidth: StyleSheet.hairlineWidth, borderColor: isLight ? "transparent" : "rgba(255,255,255,0.09)" },
  perfRow: { height: 30, justifyContent: "center" },
  perf: { marginHorizontal: 20, borderTopWidth: 1, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.18)" },
  notch: { position: "absolute", top: 0, width: 30, height: 30, borderRadius: 15, backgroundColor: color.bg },
  est: { backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 },
});
