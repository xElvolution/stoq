// Starts the Plumb engine when the server boots, so the board is warm before the first visitor.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.PLUMB_AUTOSTART === "0") return;
  const { ensureStarted } = await import("@/lib/plumb/engine");
  ensureStarted();
}
