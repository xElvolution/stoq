import { PendingRoute } from "@/features/route/PendingRoute";

/** Web parity: /app/asset/[symbol] */
export default function AssetSymbolScreen() {
  return <PendingRoute title="Asset" web="/app/asset/[symbol]" />;
}
