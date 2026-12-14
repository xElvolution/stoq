/** Shapes the Phoenix API route hands to the browser. Numbers are plain USD or base units. */

export const PHOENIX_APP = "https://www.phoenix.trade";
export const solscanTx = (sig: string) => `https://solscan.io/tx/${sig}`;

export type PhxClass = "stocks" | "crypto" | "commodities" | "fx";

export interface PhxMarket {
  symbol: string;
  name: string;
  cls: PhxClass;
  logo: string | null;
  active: boolean;
  maxLeverage: number;
  takerFee: number;
  makerFee: number;
  /** smallest order step in base units */
  lot: number;
  mark: number | null;
  /** fraction, 0.012 = +1.2% */
  change24h: number | null;
  volume24h: number | null;
  oiBase: number | null;
  /** fraction per hour, what longs pay when positive */
  fundingHour: number | null;
  /** fraction per year at the current hourly rate */
  fundingYear: number | null;
  /** next session change for markets that follow an exchange calendar, ISO time */
  nextSession: string | null;
}

export interface PhxBook { slot: number; bids: [number, number][]; asks: [number, number][] }

export interface PhxFill { price: number; size: number; side: "buy" | "sell"; ts: number; sig: string }

export interface PhxCandle { ts: number; open: number; high: number; low: number; close: number; volume: number }

export interface PhxPosition {
  symbol: string;
  /** base units, negative for a short */
  size: number;
  entry: number;
  mark: number | null;
  value: number | null;
  upnl: number | null;
  liq: number | null;
}

export interface PhxOrder { id: string; symbol: string; side: "buy" | "sell"; price: number; remaining: number; reduceOnly: boolean; placedAt: number | null }

export interface PhxTrade { symbol: string; price: number; delta: number; pnl: number; fee: number; ts: number; sig: string }

export interface PhxAccount {
  authority: string;
  /** Phoenix trader state: uninitialized until the account is activated */
  state: string;
  registered: boolean;
  canTrade: boolean;
  collateral: number;
  equity: number;
  available: number;
  withdrawable: number;
  upnl: number;
  initialMargin: number;
  maintenanceMargin: number;
  riskTier: string | null;
  positions: PhxPosition[];
  orders: PhxOrder[];
  trades: PhxTrade[];
  wallet: { usdc: number | null; sol: number | null };
}
