"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useAuthProgress } from "./auth-progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { DemoNote } from "@/components/shared/demo-note";
import { adoptServerUser, normalizeEmail } from "@/lib/actions";
import { authenticate, type AuthUi } from "@/lib/auth-client";
import { demoPassword } from "@/lib/demo-password";
import { validPassword, PASSWORD_HINT } from "@/lib/password-policy";
import { useSession } from "@/lib/session";
import { safeNext } from "@/lib/utils";
import { ApiError } from "@/lib/store";

type Mode = "login" | "setup" | "recovery";

export function AdultAuthForm({ next, label, newHint, demoEmail, demoHint, auth }: {
  next?: string;
  label: string;
  /** Who should create an account, shown above that button. Without it the form only signs in (teachers). */
  newHint?: string;
  demoEmail: string;
  demoHint: ReactNode;
  auth: AuthUi;
}) {
  const { t } = useTranslation();
  const { run, replace } = useAuthProgress();
  const hydrated = useSession() !== undefined;
  const demo = auth.mode === "demo";
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [challenge, setChallenge] = useState<{ demoCode?: string; expires: number } | null>(null);
  const [proof, setProof] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const login = mode === "login";
  const recovery = mode === "recovery";
  const showPassword = login || (recovery ? !!proof : !challenge);
  const submitLabel = login ? "Sign in" : recovery ? (proof ? "Reset password" : challenge ? "Verify code" : "Send code")
    : challenge ? "Verify email" : "Create account";

  function changeMode(value: Mode) {
    setMode(value);
    setChallenge(null);
    setProof("");
    setPassword("");
    setConfirmPassword("");
    setCode("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const resend = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("name") === "resend";
    const address = normalizeEmail(email);
    if (!address) return setError(t("Enter your email address."));
    if (!z.email().safeParse(address).success) return setError(t("Enter an email address like name@example.com."));
    if (showPassword && !resend) {
      if (login && !password) return setError(t("Enter your password."));
      if (!login && !validPassword(password)) return setError(PASSWORD_HINT);
      if (!login && password !== confirmPassword) return setError(t("Passwords do not match."));
    }
    setPending(true);
    setError("");
    try {
      if (auth.mode === "unavailable") throw new ApiError("failed", "Sign-in isn’t available right now. Try again later.");
      if (resend || (!challenge && !proof && (recovery || (!demo && !login)))) {
        if (!demo) await run("Sending code…", () => authenticate("request", address, { purpose: recovery ? "recovery" : "setup" }));
        const demoCode = demo ? String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0") : undefined;
        setChallenge({ demoCode, expires: Date.now() + 600000 });
        setCode("");
        return;
      }
      if (challenge && (code.length !== 6 || (demo && (challenge.demoCode !== code || challenge.expires <= Date.now()))))
        return setError(t("Invalid or expired code. Request a new code and try again."));
      if (recovery && challenge) {
        const result = demo ? { proof: crypto.randomUUID() }
          : await run("Verifying code…", () => authenticate("recovery", address, { purpose: "recovery", code }));
        setProof(result.proof);
        setChallenge(null);
        setCode("");
        return;
      }
      const user = await run("Signing in…", () => {
        if (demo) return demoPassword(address, password, mode);
        if (login) return authenticate("password", address, { password });
        if (recovery) return authenticate("reset", address, { proof, password, confirmPassword, purpose: "recovery" });
        return authenticate("verify", address, { code, password, confirmPassword, purpose: "setup" });
      });
      if (user) {
        changeMode("login");
        adoptServerUser(user);
        const home = user.role === "teacher" ? "/teach" : "/family";
        replace(safeNext(next, home, home));
      }
    } catch (e) {
      setError(e instanceof ApiError ? t(e.message) : t("Check your connection and try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" noValidate onSubmit={submit}>
      <fieldset disabled={!hydrated || pending} className="flex min-w-0 flex-col gap-3">
        {!login && <h2 className="font-display text-2xl font-semibold">
          {t(challenge && !recovery ? "Check your email" : recovery ? "Reset password" : "Create account")}
        </h2>}
        {error && <Alert tone="error">{t(error)}</Alert>}
        {challenge ? (
          <>
            {demo ? <DemoNote>{t("Demo recovery code")} <strong dir="ltr">{challenge.demoCode}</strong></DemoNote> : (
              <p className="text-sm text-muted-foreground">
                {t("If {{email}} can sign in here, a six-digit code is on its way. It expires in 10 minutes.", { email })}
              </p>
            )}
            {auth.delivery === "log" && <DemoNote title={t("Local development")}>
              {t("This local server doesn’t send email. The code is printed in the terminal running the app.")}
            </DemoNote>}
            <Field>
              <FieldLabel htmlFor="otp">{t("Six-digit code (OTP)")}</FieldLabel>
              <Input id="otp" name="otp" autoFocus inputMode="numeric" autoComplete="one-time-code" dir="ltr"
                required maxLength={6} value={code} onChange={(e) => setCode(e.target.value
                  .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/[^0-9]/g, ""))} />
            </Field>
          </>
        ) : proof ? <p className="text-sm text-muted-foreground">{email}</p> : (
          <Field>
            <FieldLabel htmlFor="account-email" required>{label}</FieldLabel>
            <Input id="account-email" type="email" name="email" maxLength={254} dir="ltr" autoComplete="username"
              required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        )}
        {showPassword && <>
          <Field>
            <FieldLabel htmlFor="password">{t(recovery ? "New password" : "Password")}</FieldLabel>
            <Input id="password" name="password" type="password" required dir="ltr" maxLength={256}
              autoComplete={login ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            {!login && <FieldDescription>{t(PASSWORD_HINT)}</FieldDescription>}
          </Field>
          {!login && <Field>
            <FieldLabel htmlFor="confirm-password">{t("Confirm password")}</FieldLabel>
            <Input id="confirm-password" name="confirmPassword" type="password" required dir="ltr" maxLength={256}
              autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </Field>}
        </>}
        {!demo && !challenge && !proof && !login && <p className="text-sm text-muted-foreground">{t("We’ll email you a six-digit verification code.")}</p>}
        {login && <button type="button" onClick={() => changeMode("recovery")}
          className="-my-1 min-h-11 self-start text-[15px] font-semibold text-primary underline underline-offset-4">{t("Forgot password?")}</button>}
        <Button type="submit" size="lg" pending={pending} disabled={!!challenge && code.length !== 6}>{t(submitLabel)}</Button>
        {login && newHint && <div className="flex flex-col gap-2 border-t border-border pt-4">
          <p className="text-[15px] text-muted-foreground">{t(newHint)}</p>
          <Button type="button" variant="outline" size="lg" onClick={() => changeMode("setup")}>{t("Create account")}</Button>
        </div>}
        <div className="flex flex-wrap justify-between gap-x-4 text-[15px] font-semibold text-primary underline underline-offset-4 [&>button]:min-h-11">
          {login ? null : <>
            <button type="button" onClick={() => changeMode("login")}>{t("Back to sign in")}</button>
            {proof && <button type="button" onClick={() => changeMode("recovery")}>{t("Request a new code")}</button>}
            {challenge && <>
              <button type="button" onClick={() => changeMode(mode)}>{t("Change email")}</button>
              <button type="submit" name="resend" disabled={pending}>{t("Resend code")}</button>
            </>}
          </>}
        </div>
        {!challenge && !proof && (demo || auth.delivery === "log") && <DemoNote>
          {demoHint}{" "}
          <button type="button" className="font-semibold text-primary underline underline-offset-4"
            onClick={() => setEmail(demoEmail)}>{t("Use {{email}}", { email: demoEmail })}</button>
          {demo && <p>{t("Use a test password only. Demo accounts stay in this browser.")}</p>}
        </DemoNote>}
      </fieldset>
    </form>
  );
}
