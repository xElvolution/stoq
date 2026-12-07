# Stoq mobile

Native Stoq Finance app for Android and iOS (Expo, React Native, Expo Router). It reuses the Stoq web app's
`/api` routes and Solana devnet programs and signs in with the same Privy app (embedded Solana wallets).

## Run

```bash
npm install                       # .npmrc sets legacy-peer-deps
cp .env.example .env.local        # fill EXPO_PUBLIC_PRIVY_APP_ID, EXPO_PUBLIC_PRIVY_CLIENT_ID, EXPO_PUBLIC_API_BASE
npx expo start                    # Expo Go QR for screens; Privy sign in needs a dev build (native modules)
npx expo export -p web && node tools/preview-server.mjs   # web preview at :8090, /api proxied to STOQ_API
python3 tools/shots.py http://localhost:8090 shots /,/markets seen 3   # 390px screenshots
```

## Layout

```
index.js                    entry: polyfills, then expo-router
src/app/                    one route file per web route (see PARITY.md)
  _layout.tsx               fonts, safe area, Privy AuthProvider, SignInProvider, Stack
  onboarding.tsx            signed out first run only
  (tabs)/_layout.tsx        floating pill tab bar, onboarding redirect
  (tabs)/index.tsx          Home
src/ui/                     design system (import from "@/ui")
src/lib/                    api client, auth, config, universe (markets + crypto), dividends, format, chain/
src/features/<area>/        screen parts owned by the builder of that area
```

## Rules for screens

- Import primitives from `@/ui`; never use raw `Text` (use `Txt`, every variant has a visible color).
- Data via `useApi(path, { every })` or `getJSON/postJSON`; errors are already friendly lines. Never render raw errors.
- Real devnet or live data only. Label devnet clearly. No made up numbers.
- No uppercase labels, no em dashes, nothing green, Solana purple `#9945FF` is the only accent.
- Cards fit their content. Tiles go 1 column on phones, 3 per row from 768px via `TileGrid`.

## Store builds

Android and iOS release builds go through EAS (`eas build --platform android` and `eas build --platform ios`).
