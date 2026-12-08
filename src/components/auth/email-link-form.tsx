"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { requestMagicLink } from "@/lib/actions";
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
}: {
  role: "teacher" | "family";
  next: string;
  label: string;
  submitLabel?: string;
  demoEmail: string;
  demoHint: React.ReactNode;
  initialEmail?: string;
}) {
  const router = useRouter();
  const [sent, setSent] = React.useState<{ email: string; token: string } | null>(null);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [resent, setResent] = React.useState(false);
  const [resending, setResending] = React.useState(false);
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

  async function onSubmit(v: Values) {
    setServerError(null);
    try {
      const token = await requestMagicLink(role, v.email);
      setSent({ email: v.email.trim(), token });
      setResent(false);
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : "We couldn’t send the link. Try again.");
    }
  }

  async function resend() {
    if (!sent) return;
    setResending(true);
    try {
      const token = await requestMagicLink(role, sent.email);
      setSent({ ...sent, token });
      setResent(true);
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : "We couldn’t resend the link. Try again.");
    } finally {
      setResending(false);
    }
  }

  if (sent) {
    const verifyHref = `/sign-in/verify?token=${encodeURIComponent(sent.token)}&next=${encodeURIComponent(next)}`;
    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <MailCheck className="mt-1 size-6 shrink-0 text-primary" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <h2 ref={sentHeading} tabIndex={-1} className="font-display text-2xl font-semibold">
              Check your email
            </h2>
            <p className="text-muted-foreground">
              If <strong className="text-foreground">{sent.email}</strong> can sign in here, a link is on its way. It works once
              and expires in 15 minutes.
            </p>
          </div>
        </div>
        {resent ? (
          <p role="status" className="text-sm font-medium text-primary">
            We sent a new link. Earlier links no longer work.
          </p>
        ) : null}
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setSent(null)}>
            Change email
          </Button>
          <Button variant="secondary" onClick={resend} pending={resending} pendingLabel="Sending link…">
            Resend link
          </Button>
        </div>
        <DemoNote>
          <p>No email is sent in this prototype. Open the link the email would contain:</p>
          <Button className="mt-2" onClick={() => router.push(verifyHref)}>
            Open sign-in link (demo)
          </Button>
        </DemoNote>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <Field>
        <FieldLabel htmlFor={`${role}-email`} required>
          {label}
        </FieldLabel>
        <Input
          id={`${role}-email`}
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={`${role}-email-desc ${errors.email ? `${role}-email-err` : ""}`}
          {...form.register("email")}
        />
        <FieldDescription id={`${role}-email-desc`}>We’ll email you a one-time sign-in link. No password needed.</FieldDescription>
        <FieldError id={`${role}-email-err`}>{errors.email?.message}</FieldError>
      </Field>
      <Button type="submit" size="lg" className="w-full sm:w-auto sm:self-start" pending={isSubmitting} pendingLabel="Sending link…">
        {submitLabel}
      </Button>
      <DemoNote>
        {demoHint}{" "}
        <button
          type="button"
          className="font-semibold text-primary underline underline-offset-4"
          onClick={() => form.setValue("email", demoEmail, { shouldValidate: true })}
        >
          Use {demoEmail}
        </button>
      </DemoNote>
    </form>
  );
}
