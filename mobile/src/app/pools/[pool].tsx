import { PendingRoute } from "@/features/route/PendingRoute";

/** Web parity: /app/pools/[pool] */
export default function PoolsPoolScreen() {
  return <PendingRoute title="Pool" web="/app/pools/[pool]" />;
}
