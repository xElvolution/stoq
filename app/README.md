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
