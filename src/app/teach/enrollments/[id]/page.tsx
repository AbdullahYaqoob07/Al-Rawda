"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, EnrollmentStatusBadge, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { backToList } from "@/components/teach/use-url-filters";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/overlays";
import { confirmEnrollment, requestCorrection } from "@/lib/actions";
import { formatDateTime, formatYmd } from "@/lib/dates";
import { ApiError } from "@/lib/store";
import { AGE_BANDS } from "@/lib/types";
import { formatMoney } from "@/lib/utils";

export default function EnrollmentDetailPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const e = state.enrollments.find((x) => x.id === id && x.status !== "draft");
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [fixOpen, setFixOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [reasonErr, setReasonErr] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [listHref, setListHref] = React.useState("/teach/enrollments");
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore list filters after hydration
    setListHref(backToList("/teach/enrollments", "alr:teach-enrollments"));
  }, []);
  useDocumentTitle(e ? "Enrollment {{reference}}" : "Enrollment not found", { reference: e?.reference });

  if (!e) {
    return (
      <AccessScreen tone="missing" title={translate("Enrollment not found")} actions={<LinkButton href="/teach/enrollments">{translate("Back to enrollments")}</LinkButton>}>
        <p>{translate("It may have been removed, or the link is out of date.")}</p>
      </AccessScreen>
    );
  }
  const l = state.learners.find((x) => x.id === e.learnerId);
  const f = state.families.find((x) => x.id === e.familyId);
  const c = state.cohorts.find((x) => x.id === e.cohortId);
  const amount = `${formatMoney(e.amountCents, e.currency)} ${e.currency}`;

  async function doConfirm() {
    setPending(true);
    setError(null);
    try {
      await confirmEnrollment(e!.id);
      setConfirmOpen(false);
      setSuccess(translate("Payment confirmed. {{displayName}}’s classroom is open for both tracks, and the family can now create a classroom code.", { displayName: l?.displayName }));
      toast.success(translate("{{displayName}} confirmed", { displayName: l?.displayName }));
    } catch (err) {
      setError(err instanceof ApiError ? translate(err.message) : translate("Couldn’t confirm. Nothing changed. Try again."));
      setConfirmOpen(false);
    } finally {
      setPending(false);
    }
  }

  async function doCorrection(ev: React.FormEvent) {
    ev.preventDefault();
    if (reason.trim().length < 10) {
      setReasonErr(translate("Explain what the family needs to do, in at least 10 characters."));
      return;
    }
    setPending(true);
    try {
      await requestCorrection(e!.id, reason);
      setFixOpen(false);
      setSuccess(translate("Correction requested. The family sees your note on their enrollment."));
    } catch (err) {
      setReasonErr(err instanceof ApiError ? translate(err.message) : translate("Couldn’t send. Try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Link href={listHref} className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        {translate("← Back to enrollments")}
      </Link>
      <PageHeading eyebrow={translate("Enrollment {{reference}}", { reference: e.reference })} actions={<EnrollmentStatusBadge status={e.status} />}>
        {l?.displayName}
      </PageHeading>
      {success ? <Alert tone="success" role="status">{success}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      {e.status === "needs_action" && e.issue ? <Alert tone="warning" title={translate("Waiting on the family")}>{e.issue}</Alert> : null}

      <section aria-labelledby="details-h" className="flex max-w-[760px] flex-col gap-4 rounded-[16px] border border-border bg-card p-5 sm:p-6">
        <h2 id="details-h" className="font-display text-xl font-semibold">
          {translate("Verify these details")}
        </h2>
        <dl className="grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-[160px_1fr]">
          <dt className="text-muted-foreground">{translate("Learner")}</dt>
          <dd>
            {l?.displayName} · {translate(AGE_BANDS.find((a) => a.value === l?.ageBand)?.label ?? "")}
          </dd>
          <dt className="text-muted-foreground">{translate("Family")}</dt>
          <dd className="break-all">
            {f?.adultName || "—"} · {f?.email}
          </dd>
          <dt className="text-muted-foreground">{translate("Cohort")}</dt>
          <dd>{c?.name}</dd>
          <dt className="text-muted-foreground">{translate("Amount expected")}</dt>
          <dd className="font-semibold">{amount}</dd>
          <dt className="text-muted-foreground">{translate("Payment reference")}</dt>
          <dd className="font-mono font-semibold">{e.reference}</dd>
          <dt className="text-muted-foreground">{translate("Submitted")}</dt>
          <dd>{e.submittedAt ? formatDateTime(e.submittedAt) : "—"}</dd>
          {e.paymentDeadline ? (
            <>
              <dt className="text-muted-foreground">{translate("Pay by")}</dt>
              <dd>{formatYmd(e.paymentDeadline)}</dd>
            </>
          ) : null}
          {e.accessNote ? (
            <>
              <dt className="text-muted-foreground">{translate("Family note")}</dt>
              <dd>{e.accessNote}</dd>
            </>
          ) : null}
        </dl>
        {e.status === "pending" || e.status === "needs_action" ? (
          <div className="flex flex-wrap gap-3 border-t border-border pt-4">
            <Button onClick={() => setConfirmOpen(true)}>{translate("Confirm payment")}</Button>
            <LinkButton href={`/teach/messages?enrollment=${e.id}`} variant="secondary">
              {translate("Message family")}
            </LinkButton>
            {e.status === "pending" ? (
              <Button variant="secondary" onClick={() => setFixOpen(true)}>
                {translate("Request correction")}
              </Button>
            ) : null}
          </div>
        ) : e.status === "confirmed" ? (
          <p className="border-t border-border pt-4 text-[15px]">{e.confirmedAt ? translate("Confirmed {{when}}.", { when: formatDateTime(e.confirmedAt) }) : null} {translate("Both tracks are open.")}</p>
        ) : null}
      </section>

      <section aria-labelledby="hist-h" className="flex flex-col gap-2">
        <h2 id="hist-h" className="font-display text-xl font-semibold">
          {translate("History")}
        </h2>
        <ol className="flex flex-col gap-2 border-s-2 border-border ps-4 text-[15px]">
          {e.history.map((h) => (
            <li key={h.at + h.label}>
              <span className="font-medium">{translate(h.label)}</span> <span className="text-muted-foreground">· {formatDateTime(h.at)}</span>
            </li>
          ))}
        </ol>
      </section>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={translate("Confirm payment for {{displayName}}?", { displayName: l?.displayName })}
        description={translate("{{amount}} for {{name}}, reference {{reference}}. This opens Arabic and Qur’an for {{displayName}} and lets the family create a classroom code.", { amount, name: c?.name, reference: e.reference, displayName: l?.displayName })}
        confirmLabel={translate("Confirm payment")}
        cancelLabel={translate("Go back")}
        pending={pending}
        pendingLabel={translate("Confirming…")}
        onConfirm={doConfirm}
      />
      <Dialog open={fixOpen} onOpenChange={setFixOpen}>
        <DialogContent title={translate("Request a correction")} description={translate("The family of {{displayName}} will see this note on their enrollment status.", { displayName: l?.displayName })}>
          <form onSubmit={doCorrection} noValidate className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="reason" required>
                {translate("What needs to change?")}
              </FieldLabel>
              <Textarea
                id="reason"
                value={reason}
                onChange={(ev) => {
                  setReason(ev.target.value);
                  if (reasonErr) setReasonErr(null);
                }}
                aria-invalid={reasonErr ? true : undefined}
                aria-describedby={reasonErr ? "reason-err" : undefined}
                placeholder={translate("For example: the transfer was $90, please send the remaining $6 with the same reference.")}
              />
              <FieldError id="reason-err">{reasonErr}</FieldError>
            </Field>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={() => setFixOpen(false)}>
                {translate("Cancel")}
              </Button>
              <Button type="submit" pending={pending} pendingLabel={translate("Sending…")}>
                {translate("Send to family")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
