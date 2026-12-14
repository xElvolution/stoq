"use client";
import { use } from "react";
import { PlumbAsset } from "@/components/plumb/PlumbAsset";

export default function Page({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = use(params);
  return <PlumbAsset symbol={symbol} />;
}
