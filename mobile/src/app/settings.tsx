import { Card, Notice, Screen, ThemeSwitch, Txt, space } from "@/ui";

/** Web parity: /app/settings. Theme is live; the remaining rows follow the web Settings page as they land. */
export default function SettingsScreen() {
  return (
    <Screen title="Settings" back>
      <Card pad={space.lg}><ThemeSwitch /></Card>
      <Notice tone="warn" text="Account, security and notification settings are being built for the phone app." />
      <Txt v="sub">Matches /app/settings on Stoq web.</Txt>
    </Screen>
  );
}
