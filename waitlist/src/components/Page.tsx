"use client";
import Nav from "./Nav";
import Hero from "./Hero";
import Ticker from "./Ticker";
import Features from "./Features";
import Queue from "./Queue";
import Faq from "./Faq";
import Footer from "./Footer";
import { useWaitlist } from "./useWaitlist";

export default function WaitlistPage() {
  const w = useWaitlist();
  return (
    <main className="relative">
      <Nav joined={Boolean(w.me)} />
      <Hero w={w} />
      <Ticker />
      <Features />
      <Queue />
      <Faq />
      <Footer joined={Boolean(w.me)} />
    </main>
  );
}
