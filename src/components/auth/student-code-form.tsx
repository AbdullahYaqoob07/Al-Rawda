"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { DemoNote } from "@/components/shared/demo-note";
import { focusNextHeading } from "@/components/shared/states";
import { enterWithCode, formatCode, issueClassroomCode, normalizeCode } from "@/lib/actions";
import { ApiError, useAppState } from "@/lib/store";
import { safeNext } from "@/lib/utils";
import { isLearnerActive } from "@/lib/selectors";

const schema = z.object({
  code: z
    .string()
    .transform((v) => normalizeCode(v))
    .pipe(z.string().min(1, "Enter your classroom code.").length(6, "Classroom codes have 6 letters and numbers.")),
});
type Values = z.input<typeof schema>;

export function StudentCodeForm({ next }: { next: string | null }) {
  const router = useRouter();
  const state = useAppState();
  const [serverError, setServerError] = React.useState<string | null>(null);
  // A new code only helps when the code itself was the problem (not, say, a lost connection).
  const [codeProblem, setCodeProblem] = React.useState(true);
  const [demoCode, setDemoCode] = React.useState<string | null>(null);
  const form = useForm<Values, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { code: "" }, mode: "onTouched" });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(v: z.output<typeof schema>) {
    setServerError(null);
    try {
      await enterWithCode(v.code);
      focusNextHeading();
      router.replace(safeNext(next, "/learn", "/learn"));
    } catch (e) {
      // keep the typed value; one neutral message
      setServerError(e instanceof ApiError ? e.message : "We couldn’t check the code. Try again.");
      setCodeProblem(e instanceof ApiError && (e.code === "invalid" || e.code === "rate_limited"));
      form.setFocus("code");
    }
  }

  const demoLearners = state
    ? state.learners.filter((l) => l.familyId === "fam-demo" && isLearnerActive(state, l.id))
    : [];

  return (
    <div className="flex flex-col gap-5">
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
        {serverError ? (
          <Alert
            tone="error"
            action={
              codeProblem ? (
                <Link href="/family/sign-in?next=/family" className="text-sm font-semibold underline">
                  Ask for a new code (family sign-in)
                </Link>
              ) : undefined
            }
          >
            {serverError}
          </Alert>
        ) : null}
        <Field>
          <FieldLabel htmlFor="classroom-code" required>
            Classroom code
          </FieldLabel>
          <Input
            id="classroom-code"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ABC-123"
            className="h-14 max-w-xs text-center font-mono text-2xl tracking-[0.2em] uppercase"
            aria-invalid={errors.code || serverError ? true : undefined}
            aria-describedby={`code-desc ${errors.code ? "code-err" : ""}`}
            {...form.register("code")}
          />
          <FieldDescription id="code-desc">
            Your parent or guardian makes this code in their family area. It works once and lasts 30 minutes. You can paste
            it.
          </FieldDescription>
          <FieldError id="code-err">{errors.code?.message}</FieldError>
        </Field>
        <Button type="submit" size="child" className="w-full sm:w-auto sm:self-start" pending={isSubmitting} pendingLabel="Checking code…">
          Enter classroom
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Parent or guardian?{" "}
        <Link href="/family/sign-in" className="font-medium text-foreground underline underline-offset-4">
          Manage family enrollment
        </Link>
      </p>
      <DemoNote>
        <p>
          In the demo you can act as the parent and issue a code for an enrolled learner. A newer code replaces the old one.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {demoLearners.map((l) => (
            <Button
              key={l.id}
              size="sm"
              variant="secondary"
              onClick={async () => {
                const code = await issueClassroomCode(l.id);
                setDemoCode(`${l.displayName}: ${formatCode(code)}`);
                form.setValue("code", formatCode(code));
                form.clearErrors();
                setServerError(null);
              }}
            >
              Issue a code for {l.displayName}
            </Button>
          ))}
          {state && demoLearners.length === 0 ? <span>No confirmed learners in the demo family yet.</span> : null}
        </div>
        {demoCode ? (
          <p role="status" className="mt-2 font-mono font-semibold">
            {demoCode} (filled in above)
          </p>
        ) : null}
        <p className="mt-2 text-muted-foreground">Try an invalid code such as ZZZ-999 to see recovery.</p>
      </DemoNote>
    </div>
  );
}
