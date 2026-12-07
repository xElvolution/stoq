import { useLocalSearchParams } from "expo-router";
import { Notice, Screen, Txt } from "@/ui";

/**
 * Scaffold placeholder for a route that has not been built yet. Every route file starts here and is
 * replaced by its real screen; PARITY.md tracks which ones are still on this component.
 * Never ship a release build with any route still rendering this.
 */
export function PendingRoute({ title, web }: { title: string; web: string }) {
  const params = useLocalSearchParams();
  const p = Object.values(params).filter(Boolean).join(" ");
  return (
    <Screen title={p ? `${title} ${p}` : title} back>
      <Notice tone="warn" text="This screen is being built for the phone app." />
      <Txt v="sub">Matches {web} on Stoq web.</Txt>
    </Screen>
  );
}
