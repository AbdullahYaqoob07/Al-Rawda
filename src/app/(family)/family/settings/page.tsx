"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LogOut } from "@/components/ui/icons";
import { useFamily } from "@/components/shell/guard";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { copyText } from "@/components/family/family-widgets";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { useSignOut } from "@/components/auth/sign-out";
import { updateAdultName, updateLearnerProfile } from "@/lib/actions";
import { formatDateTime } from "@/lib/dates";
import { ApiError } from "@/lib/store";
import { AGE_BANDS, type Learner } from "@/lib/types";
import { cn, formatMoney } from "@/lib/utils";

const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Use at least 2 letters.").max(30, "Use 30 characters or fewer."),
  ageBand: z.enum(["8-9", "10-12"], { message: "Choose an age band." }),
});

function LearnerProfileForm({ learner }: { learner: Learner }) {
  const { t: translate } = useTranslation();
  const [status, setStatus] = React.useState<string | null>(null);
  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: learner.displayName, ageBand: learner.ageBand },
    mode: "onTouched",
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        setStatus(null);
        try {
          await updateLearnerProfile(learner.id, v.displayName, v.ageBand);
          form.reset(v);
          setStatus("Saved");
        } catch (e) {
          setStatus(e instanceof ApiError ? translate(e.message) : translate("Couldn’t save. Your edits are still here."));
        }
      })}
      className="grid gap-4 rounded-[14px] border border-border bg-background/60 p-4 sm:grid-cols-[1fr_200px_auto] sm:items-start"
    >
      <Field>
        <FieldLabel htmlFor={`n-${learner.id}`}>{translate("Display name")}</FieldLabel>
        <Input id={`n-${learner.id}`} aria-invalid={errors.displayName ? true : undefined} aria-describedby={`n-${learner.id}-err`} {...form.register("displayName")} />
        <FieldError id={`n-${learner.id}-err`}>{errors.displayName?.message}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={`a-${learner.id}`}>{translate("Age band")}</FieldLabel>
        <NativeSelect id={`a-${learner.id}`} {...form.register("ageBand")}>
          {AGE_BANDS.map((a) => (
            <option key={a.value} value={a.value}>
              {translate(a.label)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="flex flex-col gap-1 sm:pt-7">
        <Button type="submit" variant="secondary" disabled={!isDirty} pending={isSubmitting} pendingLabel={translate("Saving…")}>
          {translate("Save")}
        </Button>
        <p role="status" className="text-sm font-medium text-primary">
          {status}
        </p>
      </div>
    </form>
  );
}

export default function FamilySettingsPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Account");
  const signOutWithFeedback = useSignOut();
  const { state, family } = useFamily();
  const learners = state.learners.filter((l) => l.familyId === family.id);
  const enrollments = state.enrollments.filter((e) => e.familyId === family.id && e.status !== "draft");
  const [name, setName] = React.useState(family.adultName);
  const [nameStatus, setNameStatus] = React.useState<string | null>(null);
  const [showAll, setShowAll] = React.useState(false);
  const visible = showAll ? enrollments : enrollments.slice(0, 3);

  return (
    <>
      <PageHeading description={translate("Profiles, payment history and sign-out. Nothing on this page appears in the classroom.")}>
        {translate("Account")}
      </PageHeading>

      <section aria-labelledby="learners-h" className="flex flex-col gap-3">
        <h2 id="learners-h" className="font-display text-xl font-semibold">
          {translate("Learner profiles")}
        </h2>
        {learners.length ? learners.map((l) => <LearnerProfileForm key={l.id} learner={l} />) : <p className="text-muted-foreground">{translate("No learners yet.")}</p>}
      </section>

      <section aria-labelledby="pay-h" className="flex flex-col gap-3">
        <h2 id="pay-h" className="font-display text-xl font-semibold">
          {translate("Payment history")}
        </h2>
        {enrollments.length === 0 ? (
          <p className="text-muted-foreground">{translate("No submitted enrollments yet.")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-card">
            {visible.map((e) => {
              const l = state.learners.find((x) => x.id === e.learnerId);
              const c = state.cohorts.find((x) => x.id === e.cohortId);
              const label = e.status === "confirmed" ? "Confirmed" : e.status === "pending" ? "Pending" : e.status === "needs_action" ? "Needs action" : "Cancelled";
              return (
                <li key={e.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold">
                      {l?.displayName} · {formatMoney(e.amountCents, e.currency)} {e.currency}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {c?.name}
                      {e.confirmedAt ? translate(" · confirmed {{when}}", { when: formatDateTime(e.confirmedAt) }) : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={cn(
                        "text-[14px] font-semibold",
                        e.status === "confirmed" ? "text-primary" : e.status === "pending" ? "text-warning-fg" : e.status === "needs_action" ? "text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {translate(label)}
                    </span>
                    <Button size="sm" variant="ghost" onClick={() => copyText(e.reference, "Reference", translate)}>
                      {translate("Copy reference")}{" "}<span className="font-mono">{e.reference}</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {enrollments.length > 3 ? (
          <button type="button" className="min-h-11 self-start font-semibold text-primary underline underline-offset-4" aria-expanded={showAll} onClick={() => setShowAll((s) => !s)}>
            {showAll ? translate("Show fewer") : translate("Show all {{number}}", { number: enrollments.length })}
          </button>
        ) : null}
      </section>

      <section aria-labelledby="acct-h" className="flex max-w-[680px] flex-col gap-4 rounded-[16px] border border-border bg-card p-5 sm:p-6">
        <h2 id="acct-h" className="font-display text-xl font-semibold">
          {translate("Your details")}
        </h2>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={async (ev) => {
            ev.preventDefault();
            setNameStatus(null);
            try {
              await updateAdultName(family.id, name);
              setNameStatus("Saved");
            } catch (e) {
              setNameStatus(e instanceof ApiError ? translate(e.message) : translate("Couldn’t save."));
            }
          }}
        >
          <Field className="flex-1">
            <FieldLabel htmlFor="adult-name">{translate("Your name")}</FieldLabel>
            <Input id="adult-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </Field>
          <Button type="submit" variant="secondary">
            {translate("Save name")}
          </Button>
        </form>
        <p role="status" className="text-sm font-medium text-primary">
          {nameStatus}
        </p>
        <p className="text-[15px]">
          <span className="text-muted-foreground">{translate("Sign-in email:")}</span> <strong className="break-all">{family.email}</strong>
        </p>
        <p className="text-sm text-muted-foreground">{translate("Changing your email isn’t available in the pilot. Contact the instructor if it changes.")}</p>
        <Button
          variant="secondary"
          className="self-start"
          onClick={() => void signOutWithFeedback("/family/sign-in")}
        >
          <LogOut aria-hidden="true" />{" "}{translate("Sign out")}
        </Button>
      </section>
    </>
  );
}
