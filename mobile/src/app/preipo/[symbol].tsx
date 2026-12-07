import { PendingRoute } from "@/features/route/PendingRoute";

/** Web parity: /app/preipo/[symbol] */
export default function PreipoSymbolScreen() {
  return <PendingRoute title="Pre-IPO" web="/app/preipo/[symbol]" />;
}
