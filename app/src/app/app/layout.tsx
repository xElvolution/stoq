import { cookies } from "next/headers";
import AppShell from "@/components/app/AppShell";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const seenOnboarding = (await cookies()).get("stoq_onboarded")?.value === "1";
  return <AppShell seenOnboarding={seenOnboarding}>{children}</AppShell>;
}
