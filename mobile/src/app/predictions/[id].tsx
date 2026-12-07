import { PendingRoute } from "@/features/route/PendingRoute";

/** Web parity: /app/predictions/[id] */
export default function PredictionsIdScreen() {
  return <PendingRoute title="Prediction" web="/app/predictions/[id]" />;
}
