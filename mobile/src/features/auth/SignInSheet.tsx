import { createContext, useCallback, useContext, useState } from "react";
import { Platform, TextInput, View } from "react-native";
import { useAuth, type LoginMethod } from "@/lib/auth";
import { Button, Notice, Sheet, Txt, color, haptics, radius, space } from "@/ui";

type Ctx = { openSignIn: () => void };
const SignInCtx = createContext<Ctx>({ openSignIn: () => {} });
/** Opens the sign in sheet from anywhere (Connect wallet buttons, gated actions). */
export const useSignIn = () => useContext(SignInCtx);

/** Mount once at the root. Email code, Google, Apple and X through Privy; creates a Solana wallet on first sign in. */
export function SignInProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const openSignIn = useCallback(() => setOpen(true), []);
  return (
    <SignInCtx.Provider value={{ openSignIn }}>
      {children}
      <SignInSheet open={open} onClose={() => setOpen(false)} />
    </SignInCtx.Provider>
  );
}

function SignInSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"start" | "code">("start");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reset = () => { setStep("start"); setCode(""); setErr(null); setBusy(null); };
  const close = () => { reset(); onClose(); };
  const run = async (k: string, f: () => Promise<void>, after?: () => void) => {
    setBusy(k); setErr(null);
    try { await f(); haptics.done(true); after?.(); } catch (e) { haptics.done(false); setErr(e instanceof Error ? e.message : "Something went wrong. Try again."); } finally { setBusy(null); }
  };
  const oauth = (m: Exclude<LoginMethod, "email">) => run(m, () => auth.oauth(m), close);
  return (
    <Sheet open={open} onClose={close} title={step === "code" ? "Check your email" : "Sign in to Stoq"} sub={step === "code" ? "Enter the six digit code we sent." : "One account for trading, earning and borrowing. A Solana wallet is made for you."}>
      {!auth.available && <Notice tone="warn" text={Platform.OS === "web" ? "Sign in runs in the Stoq phone app. You can browse every market here." : "Sign in is not switched on in this build yet. You can browse every market."} />}
      {step === "start" ? (
        <View style={{ gap: space.md }}>
          <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor={color.faint} autoCapitalize="none" autoComplete="email" keyboardType="email-address" style={inputStyle} editable={auth.available} />
          <Button size="lg" label="Continue with email" busy={busy === "email"} disabled={!auth.available || !/.+@.+\..+/.test(email)} onPress={() => run("email", () => auth.sendEmailCode(email.trim()), () => setStep("code"))} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, marginVertical: 2 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: color.line2 }} /><Txt v="caption">or</Txt><View style={{ flex: 1, height: 1, backgroundColor: color.line2 }} />
          </View>
          <Button size="lg" kind="secondary" label="Continue with Google" busy={busy === "google"} disabled={!auth.available} onPress={() => oauth("google")} />
          {Platform.OS === "ios" && <Button size="lg" kind="secondary" label="Continue with Apple" busy={busy === "apple"} disabled={!auth.available} onPress={() => oauth("apple")} />}
          <Button size="lg" kind="secondary" label="Continue with X" busy={busy === "twitter"} disabled={!auth.available} onPress={() => oauth("twitter")} />
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          <TextInput value={code} onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))} placeholder="Code" placeholderTextColor={color.faint} keyboardType="number-pad" autoComplete="one-time-code" style={[inputStyle, { letterSpacing: 6, textAlign: "center", fontSize: 22 }]} />
          <Button size="lg" label="Sign in" busy={busy === "code"} disabled={code.length !== 6} onPress={() => run("code", () => auth.verifyEmailCode(email.trim(), code), close)} />
          <Button kind="ghost" label="Use a different email" onPress={reset} />
        </View>
      )}
      {!!err && <Notice tone="error" text={err} />}
      <Txt v="caption" align="center">Stoq runs on Solana devnet during the preview. No real funds move.</Txt>
    </Sheet>
  );
}

const inputStyle = { height: 52, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line2, color: color.ink, paddingHorizontal: space.lg, fontFamily: "Figtree_500Medium", fontSize: 16 } as const;
