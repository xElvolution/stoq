import { Suspense } from "react";
import { PlumbWallet } from "@/components/plumb/PlumbWallet";

export const metadata = { title: "Plumb wallet · Stoq" };

export default function Page() {
  return (
    <Suspense>
      <PlumbWallet />
    </Suspense>
  );
}
