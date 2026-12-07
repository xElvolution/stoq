/** The Stoq app as it runs today on devnet, in the frame of a phone. The screen follows the page theme. */
export default function Phone({ className = "" }: { className?: string }) {
  return (
    <figure className={`relative mx-auto w-[270px] sm:w-[290px] ${className}`}>
      <div className="relative rounded-[46px] p-[9px]" style={{ background: "var(--bg-3)", boxShadow: "0 0 0 1px var(--line-2), 0 50px 90px -40px rgba(0,0,0,.55)" }}>
        <div className="relative overflow-hidden rounded-[38px]" style={{ aspectRatio: "390 / 844" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/home-dark.webp" alt="The Stoq app home screen: top dividend yield, products and next payouts" width={390} height={844} loading="lazy" decoding="async" className="phone-dark absolute inset-0 h-full w-full object-cover" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/home-light.webp" alt="" aria-hidden width={390} height={844} loading="lazy" decoding="async" className="phone-light absolute inset-0 h-full w-full object-cover" />
        </div>
      </div>
      <figcaption className="mt-4 text-center text-[12.5px] font-semibold text-dim">The Stoq app today, live on devnet</figcaption>
    </figure>
  );
}
