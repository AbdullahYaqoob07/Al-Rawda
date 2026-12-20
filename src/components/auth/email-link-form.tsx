"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthProgress } from "./auth-progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { adoptServerUser, requestMagicLink } from "@/lib/actions";
import { signInCode, type AuthUi } from "@/lib/auth-client";
import { ApiError } from "@/lib/store";
import { DemoNote } from "@/components/shared/demo-note";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email address.").email("Enter an email address like name@example.com."),
});
type Values = z.infer<typeof schema>;

export function EmailLinkForm({
  role,
  next,
  label,
  submitLabel = "Send sign-in link",
  demoEmail,
  demoHint,
  initialEmail,
  auth,
}: {
  role: "teacher" | "family";
  next: string;
  label: string;
  submitLabel?: string;
  demoEmail: string;
  demoHint: React.ReactNode;
  initialEmail?: string;
  /** Server sign-in (D1) or the browser fixture; decided by the deployment, see src/server/auth.ts. */
  auth: AuthUi;
}) {
  const { t: translate } = useTranslation();
  const router = useRouter();
  const { run, replace } = useAuthProgress();
  const server = auth.mode !== "demo";
  // Sample accounts exist in the fixture and in a seeded local D1, never on a deployed Worker.
  const showSamples = auth.mode === "demo" || auth.delivery === "log";
  const [sent, setSent] = React.useState<{ email: string; token: string | null } | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [resent, setResent] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [checking, setChecking] = React.useState(false);
  const sending = server ? "Sending code…" : "Sending sign-in link…";
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!sent || checking) return;
    setChecking(true);
    setServerError(null);
    try {
      const user = await run("Signing in…", () => signInCode(role, sent.email, code));
      if (user) {
        adoptServerUser(user);
        replace(next);
      }
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : "Check your connection and try again.");
    } finally {
      setChecking(false);
    }
  }
  const sentHeading = React.useRef<HTMLHeadingElement>(null);
  const sentEmail = sent?.email;
  React.useEffect(() => {
    if (sentEmail) sentHeading.current?.focus();
  }, [sentEmail]);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: initialEmail ?? "" },
    mode: "onTouched",
  });
  const { errors, isSubmitting } = form.formState;

  async function sendLink(email: string) {
    if (!server) return requestMagicLink(role, email);
    if (auth.mode === "unavailable") throw new ApiError("failed", "Sign-in isn’t available right now. Try again later.");
    await signInCode(role, email);
    return null;
  }

  async function onSubmit(v: Values) {
    setServerError(null);
    try {
      const token = await run(sending, () => sendLink(v.email));
      setSent({ email: v.email.trim(), token });
      setResent(false);
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : "We couldn’t send the link. Try again.");
    }
  }

  async function resend() {
    if (!sent) return;
    setServerError(null);
    setCode("");
    setResending(true);
    try {
      const token = await run(sending, () => sendLink(sent.email));
      setSent({ ...sent, token });
      setResent(true);
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : "We couldn’t resend the link. Try again.");
    } finally {
      setResending(false);
    }
  }

  if (sent) {
    const verifyHref = sent.token ? `/sign-in/verify?token=${encodeURIComponent(sent.token)}&next=${encodeURIComponent(next)}` : null;
    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <MailCheck className="mt-1 size-6 shrink-0 text-primary" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 ref={sentHeading} tabIndex={-1} className="font-display text-2xl font-semibold">
              {translate("Check your email")}
            </h2>
            <p className="text-muted-foreground">
              {translate(
                server
                  ? "If {{email}} can sign in here, a six-digit code is on its way. It expires in 10 minutes."
                  : "If {{email}} can sign in here, a link is on its way. It works once and expires in 15 minutes.",
                { email: sent.email },
              )}
            </p>
          </div>
        </div>
        {resent ? (
          <p role="status" className="text-sm font-medium text-primary">
            {translate(server ? "Use the latest code in your email." : "We sent a new link. Earlier links no longer work.")}
          </p>
        ) : null}
        {serverError ? <Alert tone="error">{translate(serverError)}</Alert> : null}
        {server && (
          <form onSubmit={verify} className="flex flex-col gap-3">
            <FieldLabel htmlFor="otp">{translate("Six-digit code")}</FieldLabel>
            <Input
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              required
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/[^0-9]/g, ""))}
            />
            <Button type="submit" pending={checking} disabled={code.length !== 6 || resending}>
              {translate("Verify and sign in")}
            </Button>
          </form>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={() => {
              setSent(null);
              setCode("");
              setServerError(null);
            }}
          >
            {translate("Change email")}
          </Button>
          <Button
            variant="secondary"
            onClick={resend}
            pending={resending}
            pendingLabel={translate(server ? "Sending code…" : "Sending link…")}
          >
            {translate(server ? "Resend code" : "Resend link")}
          </Button>
        </div>
        {verifyHref ? (
          <DemoNote>
            <p>{translate("Demo accounts don’t receive email. Open the sign-in link here:")}</p>
            <Button className="mt-2" onClick={() => router.push(verifyHref)}>
              {translate("Open sign-in link (demo)")}
            </Button>
          </DemoNote>
        ) : auth.delivery === "log" ? (
          <DemoNote title={translate("Local development")}>
            <p>{translate("This local server doesn’t send email. The code is printed in the terminal running the app.")}</p>
          </DemoNote>
        ) : null}
      </div>
    );
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {serverError ? <Alert tone="error">{translate(serverError)}</Alert> : null}
      <Field>
        <FieldLabel htmlFor={`${role}-email`} required>
          {label}
        </FieldLabel>
        <Input
          id={`${role}-email`}
          type="email"
          dir="ltr"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={`${role}-email-desc ${errors.email ? `${role}-email-err` : ""}`}
          {...form.register("email")}
        />
        <FieldDescription id={`${role}-email-desc`}>
          {translate(
            server ? "We’ll email you a six-digit sign-in code." : "We’ll email you a one-time sign-in link. No password needed.",
          )}
        </FieldDescription>
        <FieldError id={`${role}-email-err`}>{errors.email?.message && translate(errors.email.message)}</FieldError>
      </Field>
      <Button
        type="submit"
        size="lg"
        className="w-full sm:w-auto sm:self-start"
        pending={isSubmitting}
        pendingLabel={translate(server ? "Sending code…" : "Sending link…")}
      >
        {translate(server ? "Send sign-in code" : submitLabel)}
      </Button>
      {showSamples ? (
        <DemoNote>
          {demoHint}{" "}
          <button
            type="button"
            className="font-semibold text-primary underline underline-offset-4"
            onClick={() => form.setValue("email", demoEmail, { shouldValidate: true })}
          >
            {translate("Use {{email}}", { email: demoEmail })}
          </button>
        </DemoNote>
      ) : null}
    </form>
  );
}
