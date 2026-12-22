"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Textarea } from "@/components/ui/input";
import { GradeBadge } from "@/components/grades/grade-ui";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { ArabicAware } from "@/components/learn/lesson-view";
import { sendFeedback } from "@/lib/actions";
import { formatDateTime } from "@/lib/dates";
import { ApiError } from "@/lib/store";
import type { AppState, Attempt } from "@/lib/types";
import { cn } from "@/lib/utils";

export const HOMEWORK_OUT_OF = 10;

const schema = z.object({
  score: z
    .string()
    .trim()
    .min(1, `Enter a mark out of ${HOMEWORK_OUT_OF}.`)
    .refine((v) => /^\d+(\.5)?$/.test(v) && Number(v) <= HOMEWORK_OUT_OF, `Enter a mark from 0 to ${HOMEWORK_OUT_OF} (halves allowed).`),
  nextStep: z
    .string()
    .trim()
    .min(15, "Write one concrete next step the student can practice (at least 15 characters).")
    .max(400, "Keep feedback to one short next step (400 characters or fewer)."),
  revisionAllowed: z.boolean(),
});
type Values = z.infer<typeof schema>;

export function ReviewDetail({ state, attempt, reviewer, nextHref, onSend, headingLevel = 2 }: { state: AppState; attempt: Attempt; reviewer: string; nextHref?: string; onSend?: () => void; headingLevel?: 1 | 2 }) {
  const { t: translate } = useTranslation();
  const learner = state.learners.find((l) => l.id === attempt.learnerId);
  const asg = state.assignments.find((a) => a.id === attempt.assignmentId);
  const history = state.attempts.filter((a) => a.learnerId === attempt.learnerId && a.assignmentId === attempt.assignmentId && a.id !== attempt.id);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [sentNow, setSentNow] = React.useState(false);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { score: "", nextStep: "", revisionAllowed: true }, mode: "onTouched" });
  const { errors, isSubmitting } = form.formState;
  const H = `h${headingLevel}` as "h2";
  const statusRef = React.useRef<HTMLDivElement>(null);
  const scoreValue = useWatch({ control: form.control, name: "score" });
  const markRec = state.marks.find((m) => m.source?.attemptId === attempt.id);
  React.useEffect(() => {
    if (sentNow) statusRef.current?.focus();
  }, [sentNow]);

  async function onSubmit(v: Values) {
    setServerError(null);
    onSend?.();
    try {
      await sendFeedback(attempt.id, v.nextStep, v.revisionAllowed, reviewer, { score: Number(v.score), outOf: HOMEWORK_OUT_OF });
      setSentNow(true);
      toast.success(translate("Feedback sent"));
    } catch (e) {
      setServerError(e instanceof ApiError ? translate(e.message) : translate("Feedback wasn’t sent. Your text is still here. Try again."));
    }
  }

  return (
    <article className="flex min-w-0 flex-col gap-5">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">
          {asg?.track === "arabic" ? translate("Arabic") : translate("Qur’an")}{" "}{translate("· Attempt {{number}}", { number: attempt.number })}
        </p>
        <H tabIndex={-1} className="font-display text-[26px] font-semibold leading-tight">
          {learner?.displayName}: <ArabicAware text={asg?.title ?? ""} />
        </H>
        <p className="text-[15px] text-muted-foreground">{translate("Sent")}{" "}{formatDateTime(attempt.submittedAt)}</p>
      </header>
      <details className="rounded-[14px] border border-border bg-card px-4">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">{translate("Assignment instructions")}</summary>
        <p className="pb-4 text-[15px]">
          <ArabicAware text={asg?.instructions ?? ""} />
        </p>
      </details>
      <section aria-label={translate("Learner’s response")} className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4">
        <p className="text-sm font-semibold text-muted-foreground">{translate("Response")}</p>
        {attempt.text ? (
          <p dir="auto" className="whitespace-pre-wrap font-arabic text-[20px] leading-9">
            {attempt.text}
          </p>
        ) : (
          <p className="text-muted-foreground">{translate("No written response.")}</p>
        )}
        {attempt.recording ? (
          <p className="text-[15px]">
            {attempt.recording.source === "in_class"
              ? translate("Will read in class.")
              : `${translate("Recording: {{name}}", { name: attempt.recording.name })}. ${translate("Listen to the reading with the student in class.")}`}
          </p>
        ) : null}
      </section>
      {history.length ? (
        <section aria-label={translate("Earlier attempts")} className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-muted-foreground">{translate("Earlier attempts")}</p>
          {history.map((h) => (
            <div key={h.id} className="rounded-[12px] border border-border p-3 text-[15px]">
              {translate("Attempt {{number}}:", { number: h.number })}{" "}{h.feedback ? `“${h.feedback.nextStep}”` : translate("not reviewed")}
            </div>
          ))}
        </section>
      ) : null}

      {attempt.status === "reviewed" ? (
        <div ref={statusRef} tabIndex={-1} role="status" className="flex flex-col gap-2 rounded-[12px] border border-border border-s-[3px] border-s-primary bg-card px-4 py-3.5">
          <p className="font-semibold text-primary">
            {sentNow ? translate("Feedback sent.") : translate("Feedback sent by {{reviewer}}.", { reviewer: attempt.feedback?.reviewer })}{" "}
            {translate("{{displayName}} can see it in the classroom.", { displayName: learner?.displayName })}
          </p>
          {markRec ? (
            <p className="flex flex-wrap items-center gap-2 text-foreground">
              <span className="font-display text-[22px] font-semibold tabular-nums">
                {markRec.score}/{markRec.outOf}
              </span>
              <GradeBadge pct={(markRec.score / markRec.outOf) * 100} size="sm" />
            </p>
          ) : null}
          <p className="text-foreground">“{attempt.feedback?.nextStep}”</p>
          <p className="text-sm text-foreground">
            {attempt.feedback?.revisionAllowed ? translate("A new attempt is allowed.") : translate("No new attempt requested.")} · {attempt.feedback ? formatDateTime(attempt.feedback.reviewedAt) : ""}
          </p>
          {nextHref ? (
            <Link href={nextHref} className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4">
              {translate("Next submission →")}
            </Link>
          ) : null}
        </div>
      ) : (
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4 rounded-[14px] border border-border bg-card p-4">
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <Field>
            <FieldLabel htmlFor={`mk-${attempt.id}`} required>
              {translate("Mark (out of {{HOMEWORK_OUT_OF}})", { HOMEWORK_OUT_OF })}
            </FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id={`mk-${attempt.id}`}
                inputMode="decimal"
                className="w-24 text-center font-semibold tabular-nums"
                aria-invalid={errors.score ? true : undefined}
                aria-describedby={`mk-${attempt.id}-desc${errors.score ? ` mk-${attempt.id}-err` : ""}`}
                {...form.register("score")}
              />
              <div role="group" aria-label={translate("Quick marks")} className="flex flex-wrap gap-1.5">
                {[10, 9, 8, 7, 6, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => form.setValue("score", String(n), { shouldValidate: true, shouldDirty: true })}
                    aria-pressed={scoreValue === String(n)}
                    className={cn(
                      "size-10 rounded-[10px] border text-[15px] font-semibold tabular-nums transition-[background-color,border-color,color,transform] duration-[var(--dur-2)] active:scale-95",
                      scoreValue === String(n) ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-foreground/50",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {scoreValue && !errors.score && /^\d+(\.5)?$/.test(scoreValue) && Number(scoreValue) <= HOMEWORK_OUT_OF ? (
                <GradeBadge pct={(Number(scoreValue) / HOMEWORK_OUT_OF) * 100} size="sm" className="pop-in" />
              ) : null}
            </div>
            <FieldDescription id={`mk-${attempt.id}-desc`}>{translate("Counts toward the homework part of the subject grade and appears on the weekly report.")}</FieldDescription>
            <FieldError id={`mk-${attempt.id}-err`}>{errors.score?.message}</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor={`fb-${attempt.id}`} required>
              {translate("Feedback for the student")}
            </FieldLabel>
            <Textarea
              id={`fb-${attempt.id}`}
              rows={4}
              dir="auto"
              aria-invalid={errors.nextStep ? true : undefined}
              aria-describedby={`fb-${attempt.id}-desc${errors.nextStep ? ` fb-${attempt.id}-err` : ""}`}
              {...form.register("nextStep")}
            />
            <FieldDescription id={`fb-${attempt.id}-desc`}>
              {translate("One concrete next step, for example: “Listen to the example again, then try the first sound.”")}
            </FieldDescription>
            <FieldError id={`fb-${attempt.id}-err`}>{errors.nextStep?.message}</FieldError>
          </Field>
          <label className="flex items-start gap-3">
            <Checkbox {...form.register("revisionAllowed")} />
            <span>{translate("Allow a new attempt after this feedback")}</span>
          </label>
          <Button type="submit" className="self-start" pending={isSubmitting} pendingLabel={translate("Sending…")}>
            {translate("Send feedback")}
          </Button>
          <Badge tone="outline" className="self-start">{translate("Not sent yet")}</Badge>
        </form>
      )}
    </article>
  );
}
