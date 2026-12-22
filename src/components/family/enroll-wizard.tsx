"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Pencil } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Checkbox, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { LeaveGuard } from "@/components/shared/leave-guard";
import { focusNextHeading } from "@/components/shared/states";
import { saveEnrollmentCohort, saveEnrollmentLearner, submitEnrollment } from "@/lib/actions";
import { formatDateTime, formatYmd } from "@/lib/dates";
import { ApiError } from "@/lib/store";
import { PILOT } from "@/content/pilot";
import { AGE_BANDS, type AppState, type Enrollment, type Family } from "@/lib/types";
import { cn, formatMoney } from "@/lib/utils";

const STEPS = ["Learner", "Group and fee", "Review and submit"] as const;

const learnerSchema = z
  .object({
    learnerId: z.string(),
    displayName: z
      .string()
      .trim()
      .min(2, "Enter a first name or nickname with at least 2 letters.")
      .max(30, "Keep the name to 30 characters or fewer.")
      .regex(/^[\p{L}][\p{L}\p{M}' .-]*$/u, "Use letters, spaces, apostrophes or hyphens."),
    ageBand: z.enum(["8-9", "10-12", ""]).refine((v) => v !== "", "Choose an age band."),
    accessNote: z.string().trim().max(300, "Keep the note to 300 characters or fewer."),
  });
type LearnerValues = z.input<typeof learnerSchema>;

function Stepper({ step, enrollment }: { step: number; enrollment?: Enrollment }) {
  const { t: translate } = useTranslation();
  return (
    <ol className="flex flex-wrap gap-x-6 gap-y-2" aria-label={translate("Enrollment steps")}>
      {STEPS.map((name, i) => {
        const n = i + 1;
        const done = n < step;
        const reachable = enrollment && n <= enrollment.draftStep && n !== step;
        const inner = (
          <>
            <span
              className={cn(
                "grid size-8 place-items-center rounded-full border-[1.5px] text-sm font-bold",
                n === step ? "border-primary bg-primary text-white" : done ? "border-primary bg-accent text-primary" : "border-input text-muted-foreground",
              )}
              aria-hidden="true"
            >
              {done ? <Check className="size-4" /> : n}
            </span>
            <span className={cn("text-[15px]", n === step ? "font-semibold" : "text-muted-foreground")}>{translate(name)}</span>
          </>
        );
        return (
          <li key={name} aria-current={n === step ? "step" : undefined}>
            {reachable ? (
              <Link href={`/family/enroll/${enrollment!.id}?step=${n}`} className="flex min-h-11 items-center gap-2 underline-offset-4 hover:underline">
                {inner}
                <span className="sr-only">{done ? translate("(completed, edit)") : ""}</span>
              </Link>
            ) : (
              <span className="flex min-h-11 items-center gap-2">{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function FeeSummary({ state, enrollment, compact }: { state: AppState; enrollment?: Enrollment; compact?: boolean }) {
  const { t: translate } = useTranslation();
  const cohort = enrollment?.cohortId ? state.cohorts.find((c) => c.id === enrollment.cohortId) : undefined;
  const variableFee = state.cohorts.some((c) => c.feeCents !== PILOT.feeCents);
  const price = !cohort && variableFee ? "—" : formatMoney(cohort?.feeCents ?? PILOT.feeCents, PILOT.currency) + " " + PILOT.currency;
  const learner = enrollment ? state.learners.find((l) => l.id === enrollment.learnerId) : undefined;
  if (compact) {
    return (
      <div className="flex items-center justify-between rounded-[12px] border border-border bg-background/70 px-4 py-3 text-[15px] lg:hidden">
        <span>{translate("Pilot fee · both tracks")}</span>
        <strong>
          {price}
        </strong>
      </div>
    );
  }
  return (
    <aside aria-label={translate("Enrollment summary")} className="hidden lg:block">
      <div className="sticky top-8 flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">{translate("Summary")}</h2>
        <dl className="grid grid-cols-[80px_1fr] gap-y-2 text-[15px]">
          <dt className="text-muted-foreground">{translate("Learner")}</dt>
          <dd>{learner?.displayName ?? "—"}</dd>
          <dt className="text-muted-foreground">{translate("Group")}</dt>
          <dd>{cohort?.name ?? "—"}</dd>
          <dt className="text-muted-foreground">{translate("Tracks")}</dt>
          <dd>{translate("Arabic and Qur’an")}</dd>
          <dt className="text-muted-foreground">{translate("Length")}</dt>
          <dd>{cohort ? `${formatYmd(cohort.startDate)} – ${formatYmd(cohort.endDate)}` : "—"}</dd>
        </dl>
        <div className="flex items-center justify-between border-t border-border pt-3">
          <span>{translate("Total")}</span>
          <strong className="text-lg">{price}</strong>
        </div>
      </div>
    </aside>
  );
}

export function EnrollWizard({ state, family, enrollment, step, learnerId }: { state: AppState; family: Family; enrollment?: Enrollment; step: 1 | 2 | 3; learnerId?: string }) {
  const { t: translate } = useTranslation();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,680px)_300px] lg:justify-center">
      <div className="flex min-w-0 flex-col gap-6">
        <Stepper step={step} enrollment={enrollment} />
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">{translate("Enrollment")}</p>
          <h1 ref={headingRef} tabIndex={-1} className="font-display text-[32px] font-semibold leading-[38px] lg:text-[40px] lg:leading-[48px]">
            {translate("Step {{current}} of {{total}}:", { current: step, total: 3 })}{" "}{translate(STEPS[step - 1])}
          </h1>
        </div>
        <div key={step} className="fade-in">
          {step === 1 ? <LearnerStep state={state} family={family} enrollment={enrollment} preselect={learnerId} /> : null}
          {step === 2 && enrollment ? <CohortStep state={state} enrollment={enrollment} /> : null}
          {step === 3 && enrollment ? <ReviewStep state={state} enrollment={enrollment} /> : null}
        </div>
      </div>
      <FeeSummary state={state} enrollment={enrollment} />
    </div>
  );
}

function LearnerStep({ state, family, enrollment, preselect }: { state: AppState; family: Family; enrollment?: Enrollment; preselect?: string }) {
  const { t: translate } = useTranslation();
  const router = useRouter();
  const familyLearners = state.learners.filter((l) => l.familyId === family.id);
  const eligible = familyLearners.filter(
    (l) =>
      l.id === enrollment?.learnerId ||
      // A learner with a draft continues that draft instead of starting a second one.
      !state.enrollments.some((e) => e.learnerId === l.id && e.status !== "cancelled"),
  );
  // Only the link for a specific child preselects them. Otherwise typing a name would rename an existing learner.
  const current = enrollment ? state.learners.find((l) => l.id === enrollment.learnerId) : eligible.find((l) => l.id === preselect);
  const [typed, setTyped] = React.useState<Pick<LearnerValues, "displayName" | "ageBand">>({ displayName: "", ageBand: "" });
  const [serverError, setServerError] = React.useState<string | null>(null);
  const form = useForm<LearnerValues>({
    resolver: zodResolver(learnerSchema),
    mode: "onTouched",
    defaultValues: {
      learnerId: current?.id ?? "new",
      displayName: current?.displayName ?? "",
      ageBand: current?.ageBand ?? "",
      accessNote: enrollment?.accessNote ?? "",
    },
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const learnerId = useWatch({ control: form.control, name: "learnerId" });

  async function onSubmit(v: LearnerValues) {
    setServerError(null);
    try {
      const id = await saveEnrollmentLearner(
        family.id,
        { learnerId: v.learnerId === "new" ? undefined : v.learnerId, displayName: v.displayName, ageBand: v.ageBand as "8-9" | "10-12", accessNote: v.accessNote },
        enrollment?.id,
      );
      form.reset(v);
      focusNextHeading();
      // Back from step 2 should reopen this draft, not a blank form (see NewEnrollmentPage).
      if (!enrollment) window.history.replaceState({ ...window.history.state, alrDraft: id }, "");
      router.push(`/family/enroll/${id}?step=2`);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "We couldn’t save this step. Your answers are still here. Try again.";
      if (e instanceof ApiError && e.field === "learnerId") form.setError("displayName", { message: msg });
      else setServerError(msg);
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit, () => setServerError(null))} className="flex flex-col gap-6">
      <LeaveGuard when={isDirty && !isSubmitting} />
      {serverError ? <Alert tone="error">{translate(serverError)}</Alert> : null}
      {eligible.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-semibold">{translate("Who is this enrollment for?")}</legend>
          {[...eligible.map((l) => ({ id: l.id, label: l.displayName })), { id: "new", label: translate("Add a new learner") }].map((o) => (
            <label key={o.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] border-[1.5px] border-input bg-card px-4 has-[:checked]:border-primary has-[:checked]:bg-accent">
              <input
                type="radio"
                value={o.id}
                className="size-5 accent-[#002f1c]"
                {...form.register("learnerId", {
                  onChange: (e) => {
                    const l = state.learners.find((x) => x.id === e.target.value);
                    // Keep what was typed for a new learner while the parent looks at the other options.
                    if (learnerId === "new") setTyped({ displayName: form.getValues("displayName"), ageBand: form.getValues("ageBand") });
                    form.setValue("displayName", l?.displayName ?? typed.displayName, { shouldDirty: true });
                    form.setValue("ageBand", l?.ageBand ?? typed.ageBand, { shouldDirty: true });
                  },
                })}
              />
              <span className="font-medium">{o.label}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <Field>
        <FieldLabel htmlFor="displayName" required>
          {learnerId === "new" ? translate("Learner’s first name or nickname") : translate("Display name")}
        </FieldLabel>
        <Input
          id="displayName"
          autoComplete="off"
          required
          aria-invalid={errors.displayName ? true : undefined}
          aria-describedby={`displayName-desc${errors.displayName ? " displayName-err" : ""}`}
          {...form.register("displayName")}
        />
        <FieldDescription id="displayName-desc">{translate("2–30 characters. No surname needed.")}</FieldDescription>
        <FieldError id="displayName-err">{errors.displayName?.message}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor="ageBand" required>
          {translate("Age band")}
        </FieldLabel>
        <NativeSelect
          id="ageBand"
          required
          aria-invalid={errors.ageBand ? true : undefined}
          aria-describedby={`ageBand-desc${errors.ageBand ? " ageBand-err" : ""}`}
          {...form.register("ageBand")}
        >
          <option value="">{translate("Choose an age band")}</option>
          {AGE_BANDS.map((a) => (
            <option key={a.value} value={a.value}>
              {translate(a.label)}
            </option>
          ))}
        </NativeSelect>
        <FieldDescription id="ageBand-desc">{translate("The pilot is for ages 8 to 12. We don’t ask for a birth date.")}</FieldDescription>
        <FieldError id="ageBand-err">{errors.ageBand?.message}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor="accessNote">{translate("Anything the teacher should know? (optional)")}</FieldLabel>
        <Textarea
          id="accessNote"
          rows={3}
          aria-invalid={errors.accessNote ? true : undefined}
          aria-describedby={`accessNote-desc${errors.accessNote ? " accessNote-err" : ""}`}
          {...form.register("accessNote")}
        />
        <FieldDescription id="accessNote-desc">{translate("For example, access needs for class. Up to 300 characters.")}</FieldDescription>
        <FieldError id="accessNote-err">{errors.accessNote?.message}</FieldError>
      </Field>
      <FeeSummary state={state} enrollment={enrollment} compact />
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Link href="/family" className="inline-flex min-h-12 items-center justify-center rounded-[12px] px-5 font-semibold hover:bg-muted">
          {translate("Cancel")}
        </Link>
        <Button type="submit" size="lg" className="w-full sm:w-auto" pending={isSubmitting} pendingLabel={translate("Saving…")}>
          {translate("Save and continue")}
        </Button>
      </div>
    </form>
  );
}

const cohortSchema = z.object({ cohortId: z.string().min(1, "Choose a group to continue.") });

function CohortStep({ state, enrollment }: { state: AppState; enrollment: Enrollment }) {
  const { t: translate } = useTranslation();
  const router = useRouter();
  // A stale/full cohort on submit returns here with the reason (learner data intact).
  const [serverError, setServerError] = React.useState<string | null>(() => {
    const msg = sessionStorage.getItem("alr:cohort-error");
    sessionStorage.removeItem("alr:cohort-error");
    return msg;
  });
  const [checkedAt] = React.useState(() => new Date());
  const form = useForm<z.infer<typeof cohortSchema>>({
    resolver: zodResolver(cohortSchema),
    defaultValues: { cohortId: enrollment.cohortId ?? (state.cohorts.find((c) => c.status === "open" && c.seatsTaken < c.capacity)?.id ?? "") },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(v: z.infer<typeof cohortSchema>) {
    setServerError(null);
    try {
      await saveEnrollmentCohort(enrollment.id, v.cohortId);
      focusNextHeading();
      router.push(`/family/enroll/${enrollment.id}?step=3`);
    } catch (e) {
      setServerError(e instanceof ApiError ? translate(e.message) : translate("We couldn’t save this step. Try again."));
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {serverError ? <Alert tone="error">{translate(serverError)}</Alert> : null}
      <p role="status" className="text-sm text-muted-foreground">
        {translate("Availability checked {{date}}. All times are {{timezone}}.", { date: formatDateTime(checkedAt.toISOString()), timezone: translate(PILOT.timezoneLabel) })}
      </p>
      <fieldset className="flex flex-col gap-3" aria-describedby={errors.cohortId ? "cohort-err" : undefined}>
        <legend className="mb-2 text-[15px] font-semibold">{translate("Choose a group")}</legend>
        {state.cohorts.length ? null : <p>{translate("No groups are open yet. Your details are saved.")}</p>}
        {state.cohorts.map((c) => {
          const full = c.status !== "open" || c.seatsTaken >= c.capacity;
          const seats = c.capacity - c.seatsTaken;
          return (
            <label
              key={c.id}
              className={cn(
                "flex gap-3 rounded-[14px] border-[1.5px] border-input bg-card p-4 has-[:checked]:border-primary has-[:checked]:bg-accent",
                full ? "cursor-not-allowed opacity-75" : "cursor-pointer",
              )}
            >
              <input type="radio" value={c.id} disabled={full} className="mt-1 size-5 accent-[#002f1c]" {...form.register("cohortId")} />
              <span className="flex min-w-0 flex-col gap-1 wrap-anywhere">
                <span className="font-semibold">{c.name} · {formatMoney(c.feeCents, c.currency)} {c.currency}</span>
                <span className="text-[15px]">
                  {translate(c.schedule)}
                </span>
                <span className="text-[15px] text-muted-foreground">
                  {formatYmd(c.startDate, { month: "short", day: "numeric" })} – {formatYmd(c.endDate, { month: "short", day: "numeric", year: "numeric" })} · {c.accessPeriod}
                </span>
                <span className={cn("text-sm font-semibold", full ? "text-destructive" : "text-primary")}>
                  {full ? translate("Cohort full") : translate(seats === 1 ? "{{count}} place left" : "{{count}} places left", { count: seats })}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <FieldError id="cohort-err">{errors.cohortId?.message}</FieldError>
      <div className="rounded-[14px] border border-border bg-background/60 p-4 text-[15px]">
        <p>{translate("Arabic and Qur’an")}</p>
        <p className="mt-1 text-muted-foreground">{translate("Payment: {{method}}. You’ll see transfer details after submitting.", { method: translate(PILOT.paymentMethod) })}</p>
      </div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Button type="button" variant="secondary" size="lg" onClick={() => router.push(`/family/enroll/${enrollment.id}?step=1`)}>
          {translate("Back")}
        </Button>
        <Button type="submit" size="lg" className="w-full sm:w-auto" pending={isSubmitting} pendingLabel={translate("Checking availability…")}>
          {translate("Save and continue")}
        </Button>
      </div>
    </form>
  );
}

const reviewSchema = z.object({ terms: z.boolean().refine((v) => v, "Confirm that you’ve read the pilot terms.") });

function ReviewStep({ state, enrollment }: { state: AppState; enrollment: Enrollment }) {
  const { t: translate } = useTranslation();
  const router = useRouter();
  const learner = state.learners.find((l) => l.id === enrollment.learnerId);
  const cohort = state.cohorts.find((c) => c.id === enrollment.cohortId);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const form = useForm<z.infer<typeof reviewSchema>>({ resolver: zodResolver(reviewSchema), defaultValues: { terms: false } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit() {
    setServerError(null);
    try {
      await submitEnrollment(enrollment.id);
      focusNextHeading();
      router.replace(`/family/enroll/${enrollment.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.field === "cohortId") {
        sessionStorage.setItem("alr:cohort-error", e.message);
        router.replace(`/family/enroll/${enrollment.id}?step=2`);
        return;
      }
      setServerError(e instanceof ApiError ? translate(e.message) : translate("Your enrollment hasn’t been sent. Try again."));
    }
  }

  const total = `${formatMoney(enrollment.amountCents, enrollment.currency)} ${enrollment.currency}`;
  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
      {serverError ? <Alert tone="error">{translate(serverError)}</Alert> : null}
      <section aria-labelledby="rev-learner" className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="rev-learner" className="font-sans text-[16px] font-semibold">{translate("Learner")}</h2>
          <Link href={`/family/enroll/${enrollment.id}?step=1`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-primary underline underline-offset-4">
            <Pencil className="size-4" aria-hidden="true" />{" "}{translate("Edit learner")}
          </Link>
        </div>
        <p>
          {learner?.displayName} · {translate(AGE_BANDS.find((a) => a.value === learner?.ageBand)?.label ?? "")}
        </p>
        {enrollment.accessNote ? <p className="text-muted-foreground">{translate("Note:")}{" "}{enrollment.accessNote}</p> : null}
      </section>
      <section aria-labelledby="rev-cohort" className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="rev-cohort" className="font-sans text-[16px] font-semibold">{translate("Group and access")}</h2>
          <Link href={`/family/enroll/${enrollment.id}?step=2`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-primary underline underline-offset-4">
            <Pencil className="size-4" aria-hidden="true" />{" "}{translate("Edit cohort")}
          </Link>
        </div>
        <p>{cohort?.name}</p>
        <p className="text-muted-foreground">
          {cohort?.schedule} · {PILOT.timezoneLabel}
        </p>
        <p className="text-muted-foreground">{cohort?.accessPeriod}</p>
      </section>
      <div className="flex flex-col gap-2">
        <label className="flex items-start gap-3">
          <Checkbox
            aria-invalid={errors.terms ? true : undefined}
            aria-describedby={errors.terms ? "terms-err" : undefined}
            {...form.register("terms")}
          />
          <span>
            {translate("I understand payment is by bank transfer, and the classroom opens once it’s confirmed.")}{" "}
            <Link href="/how-it-works" target="_blank" className="font-medium text-primary underline underline-offset-4">
              {translate("Read the terms (opens in a new tab)")}
            </Link>
          </span>
        </label>
        <FieldError id="terms-err">{errors.terms?.message}</FieldError>
      </div>
      <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-background/70 p-4">
        <div className="flex items-center justify-between text-[17px]">
          <span>{translate("Total due · Arabic and Qur’an")}</span>
          <strong>
            {total}
          </strong>
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" size="lg" onClick={() => router.push(`/family/enroll/${enrollment.id}?step=2`)}>
            {translate("Back")}
          </Button>
          <Button type="submit" size="lg" pending={isSubmitting} pendingLabel={translate("Submitting enrollment…")}>
            {translate("Submit enrollment · {{amount}}", { amount: total })}
          </Button>
        </div>
      </div>
    </form>
  );
}
