import Image from 'next/image';
import { StrataBand } from './strata';
import { artFor } from '@/lib/sections';

/** Banner at the top of a docs page: the generated art when it exists, a drawn Strata band otherwise. */
export function Banner({ art, seed }: { art: string; seed: number }) {
  const src = artFor(art).banner;
  return (
    <div className="glass relative mb-8 aspect-[16/5] w-full overflow-hidden rounded-[22px] sm:aspect-[16/4.2]">
      {src ? (
        <Image src={src} alt="" fill priority sizes="(min-width: 1280px) 760px, 100vw" className="object-cover" />
      ) : (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(520px_220px_at_85%_20%,rgba(153,69,255,0.35),transparent_70%)]" />
          <StrataBand className="absolute inset-y-0 right-0 h-full w-[78%]" seed={seed} />
        </>
      )}
      <div className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-[rgba(201,162,255,0.16)]" />
    </div>
  );
}

/** Image for a card on the home page and in page grids. */
export function CardArt({ art, seed }: { art: string; seed: number }) {
  const src = artFor(art).card ?? artFor(art).banner;
  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[16px] bg-[#120a28]">
      {src ? (
        <Image src={src} alt="" fill sizes="(min-width: 1024px) 360px, 90vw" className="object-cover" />
      ) : (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(260px_120px_at_85%_10%,rgba(153,69,255,0.32),transparent_70%)]" />
          <StrataBand className="absolute inset-y-0 right-0 h-full w-[85%]" seed={seed} rows={6} />
        </>
      )}
    </div>
  );
}
