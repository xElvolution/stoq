# Stoq Finance

Trade, earn and borrow on stocks and crypto. On Solana.

Stoq is a trading app for tokenized stocks (xStocks) and crypto. You can split a stock into a share token and a 12 month dividend coupon, sell the coupon for cash today, provide liquidity, farm fees, use Earn vaults, lock a fixed yield, borrow USDC against coupons, trade perps, join prediction markets, and copy other traders.

## What is live today

Most programs run on Solana devnet with test tokens. Nothing in those programs trades on mainnet yet. Two things do touch mainnet: reading the real xStock multipliers and prices, and spot or Pre-IPO swaps that go through Jupiter. Treat those swaps as real money.

| Piece | Source |
| --- | --- |
| Multipliers | Token-2022 `scaledUiAmountConfig` read live from each xStock mint on Solana mainnet |
| Bump history | Public xStocks multiplier history, cross checked against the mint fields |
| xStock price | Pyth Hermes when `PYTH_API_KEY` is set, otherwise the live Solana market price from Jupiter |
| Wallet balances | Read-only balances for the connected wallet |
| Vault, pools, faucet, perps and the rest | Solana programs on devnet. Every split, trade, claim and faucet drip is a real devnet transaction with test tokens |

## Plumb: the real gap between a Solana stock token and the stock

Plumb (`/app/plumb`) answers one question for every tokenized stock on Solana: how far is the token's price from what the share is worth right now. xStocks and Ondo tokens use a Token-2022 scaled amount, so one token is not one share. Comparing the token price to the stock price without the multiplier gives a gap that is wrong by the size of the multiplier. Plumb does the multiplication, shows both numbers and grades how far to trust the result.

| Screen | Route | What it does |
| --- | --- | --- |
| Board | `/app/plumb` | Every covered token with its real gap, naive gap, grade, price source and the biggest discounts and premiums |
| Token | `/app/plumb/[symbol]` | Executable gap by size, recorded gap history, venues, share multiplier, pool, the swap ticket and the gap alert |
| Wallet | `/app/plumb/wallet` | Connected wallet (or any pasted address): xStocks and Ondo holdings, value at fair value against value at the Solana price |
| Swap ticket | on every token page | One tap Jupiter quote, built transaction and Solana simulation. It never signs or sends |
| Alerts | `/app/plumb/alerts` | A threshold per token, delivered in the app, as a browser notification and by web push |

![Plumb board](docs/plumb/board-1280.webp)

### How CoinGecko API is used

Plumb has no price database of its own. Everything that is not read from Solana comes from CoinGecko, paced in code so the free tiers are respected (a 429 pauses that lane for 65 seconds and is never shown to the user).

| Need | Endpoint | Used for |
| --- | --- | --- |
| Which tokens exist | `/rwas/issuers/{id}` and `/rwas/markets?issuer=…&asset_type=…` | The catalog of xStocks and Ondo Global Markets tokens, with Solana mint, CoinGecko id and the RWA id of the underlying stock |
| Fair value reference | `/derivatives/exchanges/{id}?include_tickers=all` for Binance, OKX and Bybit | Index prices of the stock perpetuals. Plumb takes the median of the fresh venues as the reference price and the spread between them as the agreement score |
| Solana price and pool | Onchain API `/networks/solana/tokens/multi/{mints}?include=top_pools` | Token price in USD, the biggest pool, its liquidity and 24 hour volume |
| USDC price | Onchain API `/simple/networks/solana/token_price/{usdc}` | Converts the USD price into USDC so the gap is measured in the unit a swap pays |
| Gap chart | Onchain API `/networks/solana/pools/{pool}/ohlcv/hour` | Hourly pool history on the token page |
| Token details | `/rwas/{id}?tokens=true` | The same stock on other chains, shown under Same stock elsewhere |

Plans. With `COINGECKO_API_KEY` Plumb uses `pro-api.coingecko.com` for market data and the pro onchain API, and refreshes every few seconds. With `COINGECKO_FREE_API_KEY` it uses the free plan key. With neither it runs on the public endpoints (the onchain paths are served by GeckoTerminal, CoinGecko's onchain API), more slowly. The page shows which mode it is in and attributes the data to CoinGecko and GeckoTerminal.

How a number is made.

1. Reference price = median of the fresh perpetual index prices, with venues that have not traded in 20 minutes ignored and venues more than 1.5 percent from the others set aside (they stay visible on the token page with the reason).
2. Fair value per token = reference price x the token's share multiplier (read from Solana, below).
3. Real gap = Solana price / fair value - 1.
4. Grade A to D from the number of agreeing venues, their spread, whether the US cash market is open, how old each input is, pool liquidity, the round trip cost and a pending multiplier change. Alerts never fire on grade D.

### How Solana is used

| What | How |
| --- | --- |
| Share multiplier | `getMultipleAccounts` with `jsonParsed` on each mint. The Token-2022 `scaledUiAmountConfig` extension holds the current multiplier, the next one and when it starts, so a scheduled change lowers the grade before it lands |
| Wallet holdings | The associated token account of the owner is derived for every covered mint and read with `getMultipleAccounts` and a data slice of the balance bytes. No indexer and no wallet permission is needed. A failed read is an error, never an empty wallet |
| Tradable price | Jupiter (`lite-api.jup.ag/swap/v1/quote`) quotes USDC to token and token to USDC at $100, $1,000, $10,000 and $50,000. The route mid at $1,000 is the Solana price when the round trip costs under 2 percent, otherwise the pool price is shown and labelled as a pool price |
| Swap ticket | The quote is turned into a transaction with Jupiter's `/swap` build, then run through `simulateTransaction` with signature verification off and a replaced blockhash. The receiving account is read back to report the simulated amount, compute units and any program error in plain words. The transaction is not returned to the browser, signed or sent |
| Cross-check | Where Stoq already reads a Pyth equity feed for the stock, its price is shown next to the reference on the token page |
| Connected wallet | Wallet login goes through Privy (`NEXT_PUBLIC_PRIVY_APP_ID`). Plumb only reads the public address |
| RPC | `SOLANA_RPC` first, then public nodes. Public nodes cap a read at 10 accounts and refuse owner scans, so Plumb falls back to chunks of 10 |

![Swap ticket](docs/plumb/ticket-pass-1280.webp)

### Gap alerts

Rules are saved on the device and mirrored to the server (Upstash or Vercel KV in production, a JSON file otherwise). The server checks them every minute from inside the Plumb engine, so no external scheduler is needed on a long running server. On a serverless host call `GET /api/alerts/run` every minute with `Authorization: Bearer $CRON_SECRET` and set `PLUMB_ALERTS_LOOP=0`.

- A rule fires when the real gap enters its band, then stays quiet until the gap settles back to 70 percent of the threshold.
- Only tokens with a live Jupiter route, a grade of A to C and a price under 10 minutes old are judged.
- Delivery: the in-app bell and list always; a system notification while a Stoq tab is open once you allow it; a web push message with the app closed when `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` are set and the device turned push on.

![Gap alerts](docs/plumb/alerts-1280.webp)

More captures in `docs/plumb/`: wallet, token page, a simulation that Solana rejects, and every screen at 360 px.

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

## Programs

Native Solana programs (no Anchor) live under `program/`. On-chain program and crate names still use the `coupon_*` identifiers from the first build.

## Tests

```bash
bun test test
```

On-chain tests run with Cargo from `program/`.

## License

Private. All rights reserved.
