"use client";
import { Suspense, use } from "react";
import { PlumbAsset } from "@/components/plumb/PlumbAsset";

export default function Page({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = use(params);
  return (
    <Suspense>
      <PlumbAsset symbol={symbol} />
    </Suspense>
  );
}
