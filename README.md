# Stoq Finance

Trade, earn and borrow on stocks and crypto. On Solana.

This repository holds every Stoq surface:

- `landing/` Marketing site for stoq.finance
- `app/` Web app for app.stoq.finance
- `docs/` Documentation for docs.stoq.finance
- `mobile/` iOS and Android app (Expo). Release builds for both platforms go through EAS.
- `waitlist/` Waitlist site for waitlist.stoq.finance

Each folder is its own project, with its own package.json. Install and run it from that folder. When you host them, set the site root to the matching folder.

## Landing

```bash
cd landing
bun install
cp .env.example .env.local
# set any keys listed in .env.example
bun dev
```

The site starts at http://localhost:3450. App buttons go to https://app.stoq.finance.

## App

```bash
cd app
bun install
cp .env.example .env.local
# set NEXT_PUBLIC_PRIVY_APP_ID and any optional keys listed in .env.example
bun dev
```

The app starts at http://localhost:3460. The root route opens the app home.

## Docs

```bash
cd docs
npm install
npm run dev
```

The docs start at http://localhost:3480.

## Mobile

```bash
cd mobile
npm install
cp .env.example .env.local
# set EXPO_PUBLIC_PRIVY_APP_ID, EXPO_PUBLIC_PRIVY_CLIENT_ID and EXPO_PUBLIC_API_BASE
npx expo start
```

Android and iOS builds go through EAS, for example `eas build --platform android` and `eas build --platform ios`.

## Waitlist

```bash
cd waitlist
bun install
cp .env.example .env.local
# set WAITLIST_ADMIN_TOKEN and WAITLIST_IP_SALT
bun dev
```

The site starts at http://localhost:3571.
