import { PendingRoute } from "@/features/route/PendingRoute";

/** Web parity: /app/perps?m=PAIR */
export default function PerpsPairScreen() {
  return <PendingRoute title="Perps" web="/app/perps?m=PAIR" />;
}
