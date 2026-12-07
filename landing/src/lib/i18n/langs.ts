export const LANGS = [
  { id: "en", native: "English", dir: "ltr" as const },
  { id: "fr", native: "Français", dir: "ltr" as const },
  { id: "es", native: "Español", dir: "ltr" as const },
  { id: "pt", native: "Português", dir: "ltr" as const },
  { id: "de", native: "Deutsch", dir: "ltr" as const },
  { id: "zh", native: "简体中文", dir: "ltr" as const },
  { id: "ar", native: "العربية", dir: "rtl" as const },
  { id: "ja", native: "日本語", dir: "ltr" as const },
  { id: "ko", native: "한국어", dir: "ltr" as const },
  { id: "tr", native: "Türkçe", dir: "ltr" as const },
  { id: "hi", native: "हिन्दी", dir: "ltr" as const },
] as const;
export type Lang = (typeof LANGS)[number]["id"];
export type Theme = "dark" | "light" | "system";
export const langMeta = (id: string) => LANGS.find((l) => l.id === id) ?? LANGS[0];
export const localeOf = (lang: string) => (lang === "zh" ? "zh-Hans" : lang);
