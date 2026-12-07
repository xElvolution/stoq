export const LINKS = {
  site: process.env.NEXT_PUBLIC_SITE_URL || "https://waitlist.stoq.finance",
  main: process.env.NEXT_PUBLIC_MAIN_URL || "https://stoq.finance",
  app: process.env.NEXT_PUBLIC_APP_URL || "https://stoq.finance/app",
  docs: process.env.NEXT_PUBLIC_DOCS_URL || "https://docs.stoq.finance",
  x: process.env.NEXT_PUBLIC_X_URL || "https://x.com/XElvolution",
};
export const legal = (doc: "terms" | "privacy" | "risk") => `${LINKS.main.replace(/\/$/, "")}/legal/${doc}`;
