"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <h1 className="display text-[40px] leading-none">Something went wrong.</h1>
        <p className="mt-3 text-[15px] text-ink-2">Please try again in a moment.</p>
        <button onClick={reset} className="pill mt-7 inline-flex h-12 items-center rounded-full px-6 text-[15px] font-bold">Try again</button>
      </div>
    </main>
  );
}
