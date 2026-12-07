import manifest from './art-manifest.json';

export type Section = { slug: string; art: string; title: string; blurb: string; seed: number };

/** Every docs page, the art folder it takes its banner and card from, and the card blurb on the home page. */
export const SECTIONS: Section[] = [
  { slug: '', art: 'docs-header', title: 'Getting started', blurb: 'What Stoq is, how devnet works and how to get test funds.', seed: 0 },
  { slug: 'wallet-and-sign-in', art: 'onboarding', title: 'Wallet and sign-in', blurb: 'Google, email, X or a Solana wallet, all through Privy.', seed: 1 },
  { slug: 'onboarding', art: 'onboarding', title: 'Onboarding', blurb: 'The three-step welcome that signed-out visitors see once.', seed: 2 },
  { slug: 'coupons-and-splits', art: 'splits', title: 'Coupons and splits', blurb: 'Split a stock into a share and a dividend coupon, trade each one.', seed: 3 },
  { slug: 'markets-and-perps', art: 'perps', title: 'Markets and perps', blurb: 'Spot, perps, stocks and pools, with pair pages and a full ticket.', seed: 4 },
  { slug: 'predictions', art: 'markets', title: 'Predictions and settlement', blurb: 'Price and dividend markets that settle from Pyth on a schedule.', seed: 5 },
  { slug: 'pools', art: 'pools', title: 'Pools', blurb: 'Constant product pools for coupons and shares with a 0.30% fee.', seed: 6 },
  { slug: 'farms', art: 'farms', title: 'Farms', blurb: 'Stake LP and earn a USDC share of protocol fees. No token.', seed: 7 },
  { slug: 'earn-vaults', art: 'vaults', title: 'Earn vaults', blurb: 'One tap deposit that zaps, stakes and compounds for you.', seed: 8 },
  { slug: 'fixed-yield', art: 'fixed-yield', title: 'Fixed yield', blurb: 'Buy a coupon at a discount and lock the yield to its payout date.', seed: 9 },
  { slug: 'loans', art: 'loans', title: 'Loans', blurb: 'Borrow USDC against coupons and let their dividends repay it.', seed: 10 },
  { slug: 'dividend-floor', art: 'dividend-floor', title: 'Dividend Floor', blurb: 'Pay a fee and be covered for a minimum dividend per share.', seed: 11 },
  { slug: 'pre-ipo', art: 'pre-ipo', title: 'Pre-IPO', blurb: 'Tokens that track private companies, swapped through Jupiter.', seed: 12 },
  { slug: 'copy-trading', art: 'copy-trading', title: 'Copy trading', blurb: 'Leaderboards, one-time portfolio copy and paper copy for perps.', seed: 13 },
  { slug: 'risks', art: 'portfolio', title: 'Risks', blurb: 'What can go wrong, in plain words, and the limits we enforce.', seed: 14 },
  { slug: 'brand', art: 'home-hero', title: 'Brand', blurb: 'Palette, type, Strata and how to use the logo.', seed: 15 },
  { slug: 'program-addresses', art: 'docs-header', title: 'Program addresses', blurb: 'Every devnet program id, mint and account the app uses.', seed: 16 },
];

export const sectionFor = (slug: string[] | undefined) => SECTIONS.find((s) => s.slug === (slug ?? []).join('/'));

type Art = { banner?: string; card?: string };
export const artFor = (art: string): Art => (manifest as Record<string, Art>)[art] ?? {};
