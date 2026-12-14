import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";

/** Solana's Memo program. The link transaction is signed to prove wallet ownership and is never sent to the network. */
export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const NO_BLOCKHASH = "11111111111111111111111111111111";

/** the text the wallet signs: it names the wallet and the one time challenge it answers */
export const linkMemo = (wallet: string, nonce: string) => `Stoq: link World ID to ${wallet}. Challenge ${nonce}`;

/** A memo transaction with no blockhash, so it can be signed but can never land on chain. */
export function linkTransaction(wallet: PublicKey, nonce: string): Transaction {
  const tx = new Transaction({ feePayer: wallet, recentBlockhash: NO_BLOCKHASH });
  tx.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from(linkMemo(wallet.toBase58(), nonce), "utf8") }));
  return tx;
}

/** True when `signedBase64` is the link transaction for this wallet and challenge, signed by that wallet. */
export function checkLinkTransaction(signedBase64: string, wallet: string, nonce: string): boolean {
  try {
    const tx = Transaction.from(Buffer.from(signedBase64, "base64"));
    if (!tx.feePayer || tx.feePayer.toBase58() !== wallet) return false;
    if (tx.recentBlockhash !== NO_BLOCKHASH) return false;
    if (tx.instructions.length !== 1) return false;
    const ix = tx.instructions[0];
    if (!ix.programId.equals(MEMO_PROGRAM) || ix.keys.length !== 0) return false;
    if (ix.data.toString("utf8") !== linkMemo(wallet, nonce)) return false;
    if (tx.signatures.length !== 1 || !tx.signatures[0].signature) return false;
    return tx.verifySignatures();
  } catch {
    return false;
  }
}
