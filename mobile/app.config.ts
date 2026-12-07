import type { ExpoConfig } from "expo/config";

// Public client ids only. Values come from .env.local (never committed). No secrets here.
const config: ExpoConfig = {
  name: "Stoq",
  slug: "stoq-finance",
  owner: "elvolution",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "stoq",
  userInterfaceStyle: "automatic",
  backgroundColor: "#000000",
  ios: {
    bundleIdentifier: "finance.stoq.app",
    supportsTablet: true,
    usesAppleSignIn: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: "finance.stoq.app",
    adaptiveIcon: {
      backgroundColor: "#000000",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
  },
  web: { output: "single", favicon: "./assets/images/favicon.png", backgroundColor: "#000000" },
  plugins: [
    "expo-router",
    ["expo-splash-screen", { backgroundColor: "#ffffff", dark: { backgroundColor: "#000000" }, image: "./assets/images/splash-icon.png", imageWidth: 120 }],
    "expo-secure-store",
    "expo-font",
    "expo-apple-authentication",
  ],
  experiments: { typedRoutes: false, reactCompiler: true },
  extra: {
    privyAppId: process.env.EXPO_PUBLIC_PRIVY_APP_ID ?? "",
    privyClientId: process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID ?? "",
    apiBase: process.env.EXPO_PUBLIC_API_BASE ?? "",
  },
};
export default config;
