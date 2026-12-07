import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

const SEEN = "stoq:onboarding:seen";
/** Whether a signed out visitor has already passed onboarding on this device. */
export function useOnboardingSeen() {
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => { AsyncStorage.getItem(SEEN).then((v) => setSeen(v === "1")).catch(() => setSeen(false)); }, []);
  return seen;
}
export const markOnboardingSeen = () => AsyncStorage.setItem(SEEN, "1").catch(() => {});
