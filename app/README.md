# Stoq Finance

Trade, earn and borrow on stocks and crypto. On Solana.

Stoq is a trading app for tokenized stocks (xStocks) and crypto. You can split a stock into a share token and a 12 month dividend coupon, sell the coupon for cash today, provide liquidity, farm fees, use Earn vaults, lock a fixed yield, borrow USDC against coupons, trade perps, join prediction markets, and copy other traders.

## What is live today

Most programs run on Solana devnet with test tokens. Nothing in those programs trades on mainnet yet. Three things do touch mainnet: reading the real xStock multipliers and prices, spot or Pre-IPO swaps that go through Jupiter, and Phoenix perps. Treat those swaps and Phoenix trades as real money.

| Piece | Source |
| --- | --- |
| Multipliers | Token-2022 `scaledUiAmountConfig` read live from each xStock mint on Solana mainnet |
| Bump history | Public xStocks multiplier history, cross checked against the mint fields |
| xStock price | Pyth Hermes when `PYTH_API_KEY` is set, otherwise the live Solana market price from Jupiter |
| Wallet balances | Read-only balances for the connected wallet |
| Phoenix perps | Live markets, order books, trades, candles and funding from the Phoenix API on Solana mainnet. Account activation, USDC deposits and withdrawals, market orders and closes are Phoenix transactions built with the Phoenix Rise SDK and signed by the connected wallet. Page: `/app/phoenix`, and the Phoenix tab in Markets |
| World ID | Optional. "Verified human" in Settings: a World ID proof checked server side with World's Developer Portal, linked to the wallet, one human per wallet. When it is configured, the perps faucet only serves verified wallets |
| Vault, pools, faucet, perps and the rest | Solana programs on devnet. Every split, trade, claim and faucet drip is a real devnet transaction with test tokens |

## Run the app

Needs [Bun](https://bun.sh) 1.4 or later.

```bash
bun install
cp .env.example .env.local
# set NEXT_PUBLIC_PRIVY_APP_ID and any optional keys listed in .env.example
bun dev
```

The app starts at http://localhost:3460.

See `.env.example` for every variable. Never commit `.env.local`, keypairs or keystores.

## World ID (verified human)

Settings, My info, **Verified human** lets a person prove with World ID that they are one real human. Stoq keeps only the proof's nullifier (a one way identifier scoped to this app and action), never anything about the person.

- The wallet signs a memo for a one time challenge, so only the wallet's owner can link it. That transaction is never sent to the network.
- The browser asks IDKit for a proof of human bound to that wallet (the wallet address is the signal).
- The server checks the proof with World (`POST developer.world.org/api/v4/verify/{rp_id}`), requires the expected environment, then claims the nullifier. A second wallet from the same human is refused, and so is a second human on the same wallet.
- With World ID configured, `/api/perps/faucet` only serves verified wallets. Without it nothing is gated and the Verified human row stays hidden.

Create these in the World Developer Portal (developer.world.org), then set them as server variables (see `.env.example`):

1. An app. Copy its `app_id` into `WORLD_APP_ID`.
2. World ID 4.0 for that app (the "Enable World ID 4.0" step). Copy the `rp_id` into `WORLD_RP_ID` and the signing key into `WORLD_RP_SIGNING_KEY`. The signing key is a secret: server only, never `NEXT_PUBLIC_`.
3. An action named `stoq-verified-human`, or any name you prefer set as `WORLD_ACTION`.
4. For testing, `WORLD_ENV=staging` and the World simulator. Use `production` (the default) for real people. The server rejects proofs from any other environment.

Nullifiers and verified wallets are stored in the same Redis REST store the alerts use (`KV_REST_API_URL` and `KV_REST_API_TOKEN`, or the Upstash names), or in a JSON file at `WORLD_STORE_FILE` for a single server. Use Redis on serverless hosts, because instances do not share a file.

## Programs

Native Solana programs (no Anchor) live under `program/`. On-chain program and crate names still use the `coupon_*` identifiers from the first build.

## Tests

```bash
bun test test
```

Phoenix transactions: builds every Phoenix transaction the app offers (activation, deposit, withdraw, market order, reduce only close, cancel) and simulates each one on Solana mainnet without signing or sending anything.

```bash
bun --conditions react-server scripts/phoenix-simulate.ts
```

On-chain tests run with Cargo from `program/`.

## License

Private. All rights reserved.
