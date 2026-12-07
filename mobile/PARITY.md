# Stoq mobile parity checklist

Source of truth: `/workspace/stoq-ui/app/src/app/app` (branch `stoq-ui`). One mobile route file per web route.
Status: `not started` (renders PendingRoute) · `built` (real screen, real data) · `verified` (checked at 390px phone size: no invisible text, no overlap, no dead space, no green, no uppercase).

| # | Mobile route file (src/app/...) | Web route | Status | Notes |
|---|---|---|---|---|
| 0 | `onboarding.tsx` | Onboarding (signed out only) | built | Live AAPL price card, skip, log in opens sheet |
| 0 | `(tabs)/_layout.tsx` | AppShell nav | built | Floating pill tab bar: Home, Markets, Trade, Earn, Assets |
| 0 | `features/auth/SignInSheet.tsx` | Privy login modal | built | Email code, Google, Apple (iOS), X; needs EXPO_PUBLIC_PRIVY_CLIENT_ID |
| 1 | `(tabs)/index.tsx` | `/app` (Home) | verified | Hero, icon grid, Earn and Trade tiles (3 per row from 768px), payouts, markets list |
| 2 | `(tabs)/markets.tsx` | `/app/markets` | not started | |
| 3 | `(tabs)/trade.tsx` | `/app/trade` | not started | |
| 4 | `(tabs)/earn.tsx` | `pools nav (Pools, Farms, Vaults, Fixed yield)` | not started | |
| 5 | `(tabs)/portfolio.tsx` | `/app/portfolio` | not started | |
| 6 | `asset/[symbol].tsx` | `/app/asset/[symbol]` | not started | |
| 7 | `trade/orders.tsx` | `/app/trade/orders` | not started | |
| 8 | `split.tsx` | `/app/split` | not started | |
| 9 | `strips.tsx` | `/app/strips` | not started | |
| 10 | `strategies.tsx` | `/app/strategies` | not started | |
| 11 | `autopilot.tsx` | `/app/autopilot` | not started | |
| 12 | `dividends.tsx` | `/app/dividends` | not started | |
| 13 | `div-predict.tsx` | `/app/div-predict` | not started | |
| 14 | `floor.tsx` | `/app/floor` | not started | |
| 15 | `preipo/index.tsx` | `/app/preipo` | not started | |
| 16 | `preipo/[symbol].tsx` | `/app/preipo/[symbol]` | not started | |
| 17 | `copilot.tsx` | `/app/copilot` | not started | |
| 18 | `copy/index.tsx` | `/app/copy` | not started | |
| 19 | `copy/[id].tsx` | `/app/copy/[id]` | not started | |
| 20 | `leaderboard.tsx` | `/app/leaderboard` | not started | |
| 21 | `borrow.tsx` | `/app/borrow` | not started | |
| 22 | `leverage.tsx` | `/app/leverage` | not started | |
| 23 | `margin.tsx` | `/app/margin` | not started | |
| 24 | `perps/index.tsx` | `/app/perps` | not started | |
| 25 | `perps/[pair].tsx` | `/app/perps?m=PAIR` | not started | |
| 26 | `predictions/index.tsx` | `/app/predictions` | not started | |
| 27 | `predictions/[id].tsx` | `/app/predictions/[id]` | not started | |
| 28 | `products.tsx` | `/app/products` | not started | |
| 29 | `proof.tsx` | `/app/proof` | not started | |
| 30 | `referrals.tsx` | `/app/referrals` | not started | |
| 31 | `share.tsx` | `/app/share` | not started | |
| 32 | `settings.tsx` | `/app/settings` | not started | |
| 33 | `profile.tsx` | `/app/settings (profile, avatars)` | not started | |
| 34 | `faucet.tsx` | `/app/faucet` | not started | |
| 35 | `pools/index.tsx` | `/app/pools` | not started | |
| 36 | `pools/[pool].tsx` | `/app/pools/[pool]` | not started | |
| 37 | `farms/index.tsx` | `/app/farms` | not started | |
| 38 | `farms/[pool].tsx` | `/app/farms/[pool]` | not started | |
| 39 | `vaults/index.tsx` | `/app/earn` | not started | |
| 40 | `vaults/[pool].tsx` | `/app/earn/[pool]` | not started | |
| 41 | `coupons/index.tsx` | `/app/coupons` | not started | |
| 42 | `coupons/[symbol].tsx` | `/app/coupons/[symbol]` | not started | |
| 43 | `alerts.tsx` | `/app/alerts` | not started | |
| 44 | `competitions.tsx` | `/app/competitions` | not started | |
| 45 | `whats-new.tsx` | `/app/whats-new` | not started | |

Web routes with no separate mobile file: `/app/trade` Splits tab is `split.tsx`; `/app/earn` (Vaults) is `vaults/index.tsx`; profile lives in `profile.tsx` (web keeps it inside Settings).
