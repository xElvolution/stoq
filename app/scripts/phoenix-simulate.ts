/**
 * Builds every Phoenix transaction the app offers and simulates it on Solana mainnet (no signatures, nothing
 * sent). The trader is the signer of the latest SOL fill on Phoenix, so the account is real and funded.
 *
 *   bun --conditions react-server scripts/phoenix-simulate.ts
 */
import { createSolanaRpc } from "@solana/kit";
import { PHX_API, PHX_RPC, phxAccount, phxMarkets } from "../src/lib/phoenix/server";
import { buildCancelAll, buildDeposit, buildMarketOrder, buildRegister, buildWithdraw } from "../src/lib/phoenix/tx";

const rpc = createSolanaRpc(PHX_RPC);

/** signers of recent Phoenix fills across a few busy markets */
async function activeTraders(): Promise<string[]> {
  const out = new Set<string>();
  for (const m of ["SOL", "BTC", "ETH", "NVDA", "TSLA"]) {
    const fills = await (await fetch(PHX_API + `/v1/trades/${m}/fills?limit=8`)).json();
    for (const f of fills.data) {
      const r = await fetch(PHX_RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: [f.transactionSignature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }] }) });
      const j = await r.json();
      const signer = j.result?.transaction.message.accountKeys.find((k: { signer: boolean }) => k.signer)?.pubkey;
      if (signer) out.add(signer);
    }
  }
  if (!out.size) throw new Error("no trader found");
  return [...out];
}

async function sim(label: string, b64: string) {
  const r = await rpc.simulateTransaction(b64 as never, { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed" }).send();
  const err = r.value.err ? JSON.stringify(r.value.err, (_, v) => (typeof v === "bigint" ? v.toString() : v)) : null;
  const logs = (r.value.logs ?? []).filter((l) => l.startsWith("Program log:")).slice(-3).join(" | ");
  console.log((err ? "FAIL " : "OK   ") + label.padEnd(34) + " units " + String(r.value.unitsConsumed).padStart(7) + (err ? "  " + err + "  " + logs : ""));
  return !err;
}

const traders = process.argv[2] ? [process.argv[2]] : await activeTraders();
const trader = traders[0];
const acct = await phxAccount(trader);
const markets = await phxMarkets();
const sol = markets.find((m) => m.symbol === "SOL")!;
console.log("trader", trader, "state", acct.state, "collateral", acct.collateral.toFixed(2), "positions", acct.positions.length, "wallet usdc", acct.wallet.usdc);

const results: boolean[] = [];
const lot = sol.lot.toFixed(6);
results.push(await sim("market buy 1 lot SOL", (await buildMarketOrder({ authority: trader, symbol: "SOL", side: "buy", baseUnits: lot, worstPrice: sol.mark! * 1.01, reduceOnly: false, positionCount: acct.positions.length })).transaction));
results.push(await sim("market sell 1 lot SOL", (await buildMarketOrder({ authority: trader, symbol: "SOL", side: "sell", baseUnits: lot, worstPrice: sol.mark! * 0.99, reduceOnly: false, positionCount: acct.positions.length })).transaction));
const pos = acct.positions[0];
if (pos) {
  const m = markets.find((x) => x.symbol === pos.symbol)!;
  results.push(await sim("reduce only close " + pos.symbol, (await buildMarketOrder({ authority: trader, symbol: pos.symbol, side: pos.size > 0 ? "sell" : "buy", baseUnits: Math.abs(pos.size).toFixed(6), worstPrice: m.mark! * (pos.size > 0 ? 0.98 : 1.02), reduceOnly: true, positionCount: acct.positions.length })).transaction));
}
results.push(await sim("withdraw 1 USDC", (await buildWithdraw(trader, 1_000_000n, acct.positions.length)).transaction));
results.push(await sim("cancel all SOL", (await buildCancelAll(trader, "SOL")).transaction));
let depositor: string | null = null;
for (const t of traders) { const a = t === trader ? acct : await phxAccount(t); if (a.registered && (a.wallet.usdc ?? 0) >= 1) { depositor = t; break; } }
if (depositor) results.push(await sim("deposit 1 USDC (" + depositor.slice(0, 4) + ")", (await buildDeposit(depositor, 1_000_000n)).transaction));
else console.log("skip deposit: none of " + traders.length + " recent traders holds wallet USDC");

// activation for a wallet that has SOL but no Phoenix account
const fresh = process.argv[3] || "C6CAxTMVfTcSNYQCeus2JN3eM18t35NXBd3zcmybShLx";
const fa = await phxAccount(fresh);
console.log("fresh", fresh, "state", fa.state, "sol", fa.wallet.sol);
if (!fa.registered) results.push(await sim("activate account (register)", (await buildRegister(fresh)).transaction));

console.log(results.every(Boolean) ? "ALL SIMULATIONS PASSED" : "SOME SIMULATIONS FAILED");
process.exit(results.every(Boolean) ? 0 : 1);
