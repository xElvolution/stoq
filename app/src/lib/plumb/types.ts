// Plumb: the real gap between a tokenized stock on Solana and the stock behind it.
// Every number here comes from a live source. Gaps, grades and flags are Stoq computations, not Coingecko fields.

export type Issuer = "xStocks" | "Ondo";

export type Venue = {
  exchange: string;
  exchangeId: string;
  symbol: string;
  index: number;
  last: number | null;
  funding: number | null;
  oiUsd: number | null;
  lastTraded: number; // unix seconds
  used: boolean;
  note: string | null;
};

export type PoolInfo = { name: string; address: string; dex: string; reserveUsd: number | null; volume24h: number | null };

export type ExecLeg = { sizeUsd: number; avgPrice: number; gap: number; impactPct: number | null; at: number; route: string };

export type Grade = "A" | "B" | "C" | "D";

export type Flags = { mintAuthority: boolean; freezeAuthority: boolean; pausable: boolean; paused: boolean; transferHook: boolean; token2022: boolean };

export type PlumbRow = {
  mint: string;
  symbol: string;
  name: string;
  issuer: Issuer;
  issuerId: string;
  coinId: string;
  rwaId: string;
  rwaName: string;
  rwaSymbol: string;
  assetType: string;
  image: string | null;
  decimals: number | null;
  // reference, per share, from Coingecko derivatives tickers tagged with this RWA
  ref: number | null;
  refLo: number | null;
  refHi: number | null;
  refDispersionBps: number | null;
  refAt: number | null; // ms, when the venues were read
  refNewest: number | null; // unix seconds, newest last_traded among used venues
  venues: Venue[];
  // Token-2022 scaled UI amount multiplier, read from the mint on Solana mainnet
  multiplier: number | null;
  nextMultiplier: number | null;
  nextMultiplierAt: number | null; // unix seconds, only when still in the future
  multAt: number | null;
  flags: Flags | null;
  // onchain price, Coingecko onchain (GeckoTerminal) data
  priceUsd: number | null;
  usdcUsd: number | null;
  priceUsdc: number | null;
  priceSource: "route" | "pool" | null; // route = Jupiter mid at board size, pool = last GeckoTerminal pool price
  poolPriceUsdc: number | null;
  priceAt: number | null;
  pool: PoolInfo | null;
  // derived
  fair: number | null; // reference x multiplier, per raw token
  gapNaive: number | null; // price vs reference, ignoring the multiplier
  gap: number | null; // price vs fair value
  buy: ExecLeg | null; // Jupiter route at the board size
  sell: ExecLeg | null;
  grade: Grade | null;
  gradeWhy: string[];
};

export type SessionInfo = { session: "open" | "pre" | "post" | "closed"; label: string; nextChange: number | null };

export type BoardPayload = {
  at: number;
  session: SessionInfo;
  source: { coingecko: "pro" | "keyed" | "public"; onchain: "pro" | "public" };
  boardSizeUsd: number;
  recorderSince: number | null;
  stats: { tokens: number; withPrice: number; withRef: number; venues: number; medianAbsGap: number | null; medianAbsNaive: number | null };
  rows: PlumbRow[];
  warming: boolean;
};

export type HistoryPoint = [t: number, gap: number, naive: number, ref: number, px: number];

export type Receipt = { what: string; source: string; endpoint: string; at: number | null; sample: string };

export type AssetPayload = {
  at: number;
  row: PlumbRow;
  session: SessionInfo;
  ladder: { sizeUsd: number; buy: ExecLeg | null; sell: ExecLeg | null }[];
  ladderAt: number | null;
  ladderPending: boolean;
  siblings: { mint: string; symbol: string; issuer: Issuer; priceUsdc: number | null; gap: number | null; reserveUsd: number | null; onBoard: boolean }[];
  otherChains: { issuer: string; symbol: string; chains: string[] }[];
  history: HistoryPoint[];
  candles: { t: number; c: number }[]; // hourly pool closes in USDC
  pyth: { price: number; publish: number; diffBps: number } | null;
  receipts: Receipt[];
  exchanges: string[];
};

export type WalletHolding = {
  mint: string; symbol: string; name: string; issuer: Issuer; image: string | null; rwaName: string;
  amount: number; // tokens held, before the share multiplier
  multiplier: number | null;
  shares: number; // amount x multiplier
  ref: number | null; fair: number | null; priceUsdc: number | null; priceSource: "route" | "pool" | null;
  gap: number | null; gapNaive: number | null; grade: Grade | null; poolReserveUsd: number | null;
  valueFair: number | null; valueMarket: number | null; diff: number | null;
};

export type WalletPayload = {
  at: number; owner: string; session: SessionInfo; scanned: number; dust: number;
  holdings: WalletHolding[];
  totals: { valueFair: number; valueMarket: number; diff: number; priced: number; unpriced: number };
};

export type SwapSim = {
  at: number; symbol: string; side: "buy" | "sell"; usd: number; wallet: string;
  quote: null | {
    inAmount: number; inSymbol: string; outAmount: number; outSymbol: string; minOut: number | null;
    avgPrice: number; gap: number; impactPct: number | null; route: string; slippageBps: number; fair: number;
  };
  build: null | { bytes: number; instructions: number; accounts: number; priorityFeeLamports: number | null };
  simulation: {
    ran: boolean; ok: boolean; code: null | "fees" | "balance" | "slippage" | "failed" | "route" | "build" | "rpc";
    message: string | null; unitsConsumed: number | null; receive: number | null; receiveSymbol: string;
  };
  /** always false: this ticket never signs and never sends */
  signed: false; sent: false;
};
