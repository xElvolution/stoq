import { Logo } from "@/components/Brand";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <a href="/" className="inline-flex text-ink" aria-label="Stoq early access"><Logo height={28} /></a>
        <h1 className="display mt-8 text-[44px] leading-none">Nothing here.</h1>
        <p className="mt-3 text-[15px] text-ink-2">That page doesn&apos;t exist.</p>
        <a href="/" className="pill mt-7 inline-flex h-12 items-center rounded-full px-6 text-[15px] font-bold">Back to the list</a>
      </div>
    </main>
  );
}
