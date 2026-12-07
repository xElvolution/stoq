import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const on = Platform.OS !== "web";
/** Light tap for selections and tab changes. */
export const tap = () => { if (on) Haptics.selectionAsync().catch(() => {}); };
/** Medium impact for primary buttons. */
export const press = () => { if (on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); };
/** Success or error notification after a transaction settles. */
export const done = (ok = true) => { if (on) Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {}); };
