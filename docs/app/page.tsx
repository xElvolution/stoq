import Link from 'next/link';
import Image from 'next/image';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { baseOptions } from '@/lib/layout.shared';
import { StoqGlyph } from '@/components/brand';
import { StrataBand, StrataDepth } from '@/components/strata';
import { CardArt } from '@/components/section-art';
import { SECTIONS, artFor } from '@/lib/sections';

const GROUPS: { title: string; blurb: string; slugs: string[] }[] = [
  { title: 'Start here', blurb: 'Connect, learn the flow, get test funds.', slugs: ['', 'wallet-and-sign-in', 'onboarding'] },
  { title: 'Trade', blurb: 'Split stocks, trade coupons, shares and perps, and predict outcomes.', slugs: ['coupons-and-splits', 'markets-and-perps', 'predictions'] },
  { title: 'Earn and borrow', blurb: 'Liquidity, yield, loans and cover.', slugs: ['pools', 'farms', 'earn-vaults', 'fixed-yield', 'loans', 'dividend-floor'] },
  { title: 'Discover', blurb: 'Private-company tokens and traders worth following.', slugs: ['pre-ipo', 'copy-trading'] },
  { title: 'Reference', blurb: 'Risks, brand and every address.', slugs: ['risks', 'brand', 'program-addresses'] },
];

export default function HomePage() {
  const hero = artFor('home-hero').banner;
  return (
    <HomeLayout {...baseOptions()}>
      <main className="mx-auto w-full max-w-[1200px] px-4 pb-24 sm:px-6">
        <section className="glass relative mt-6 overflow-hidden rounded-[28px] px-6 py-12 sm:mt-10 sm:px-12 sm:py-20">
          {hero ? (
            <Image src={hero} alt="" fill priority sizes="1200px" className="object-cover opacity-90" />
          ) : (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(700px_320px_at_88%_0%,rgba(153,69,255,0.38),transparent_70%)]" />
              <StrataBand className="absolute inset-y-6 right-0 hidden h-[calc(100%-3rem)] w-[56%] opacity-90 sm:block" seed={3} rows={8} />
            </>
          )}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(14,8,32,0.88)_0%,rgba(14,8,32,0.55)_55%,rgba(14,8,32,0.05)_100%)]" />
          <div className="relative max-w-[640px]">
            <StoqGlyph size={64} />
            <h1 className="mt-6 text-[40px] font-extrabold leading-[1.02] text-[#f3ecff] sm:text-[64px]">
              Everything Stoq does, <span className="text-[#b57cff]">written down.</span>
            </h1>
            <p className="mt-5 max-w-[540px] text-[17px] leading-relaxed text-[#d6cbe8]">
              Stoq splits stocks into a share and a dividend coupon, then lets you trade, pool, farm, borrow and cover them on Solana. These docs cover every mechanic, fee and formula, taken from the code that runs it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/docs" className="no-underline inline-flex h-12 items-center rounded-full bg-[#9945ff] px-7 text-[15px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(153,69,255,0.9)] transition hover:bg-[#a95bff]">Start reading</Link>
              <Link href="/docs/coupons-and-splits" className="no-underline inline-flex h-12 items-center rounded-full border border-[rgba(218,204,238,0.22)] bg-[rgba(29,18,57,0.6)] px-7 text-[15px] font-semibold text-[#f3ecff] transition hover:bg-[rgba(37,24,67,0.8)]">How coupons work</Link>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            ['Devnet today', 'Every position uses test tokens on Solana devnet. Nothing in the vault, pools, farms, loans or perps touches mainnet funds.'],
            ['Real prices', 'Prices come from Pyth. Multipliers are read from the real xStock mints on mainnet and mirrored daily.'],
            ['Read the source', 'Each page names the program and the exact rule it enforces, so you can check the claim on chain.'],
          ].map(([t, b]) => (
            <div key={t} className="glass rounded-[20px] p-5">
              <div className="font-display text-[18px] font-bold text-[#f3ecff]">{t}</div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#b4a3cd]">{b}</p>
            </div>
          ))}
        </section>

        {GROUPS.map((g) => (
          <section key={g.title} className="mt-14">
            <h2 className="text-[26px] font-bold text-[#f3ecff]">{g.title}</h2>
            <p className="mt-1 text-[15px] text-[#b4a3cd]">{g.blurb}</p>
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {g.slugs.map((slug) => {
                const s = SECTIONS.find((x) => x.slug === slug)!;
                return (
                  <Link key={slug || 'start'} href={slug ? `/docs/${slug}` : '/docs'} className="glass group no-underline flex flex-col gap-3 rounded-[22px] p-3 transition hover:-translate-y-0.5 hover:border-[rgba(201,162,255,0.4)]">
                    <CardArt art={s.art} seed={s.seed} />
                    <div className="px-2 pb-2">
                      <div className="font-display text-[19px] font-bold text-[#f3ecff]">{s.title}</div>
                      <p className="mt-1 text-[14px] leading-relaxed text-[#b4a3cd]">{s.blurb}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        <div className="mt-16 overflow-hidden rounded-[24px] opacity-90"><StrataDepth height={90} /></div>
        <p className="mt-6 text-center text-[13px] text-[#8f7fae]">Stoq Finance docs. Devnet build, test tokens only.</p>
      </main>
    </HomeLayout>
  );
}
