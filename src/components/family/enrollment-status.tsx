"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { RefreshCw } from "@/components/ui/icons";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EnrollmentStatusBadge, LinkButton, PageHeading } from "@/components/shared/states";
import { EnterClassroomButton, PaymentInstructions } from "@/components/family/family-widgets";
import { cohortToday, formatDateTime, formatSession, formatYmd } from "@/lib/dates";
import { nextClass } from "@/lib/selectors";
import { ApiError, simulateRead } from "@/lib/store";
import type { AppState, Enrollment } from "@/lib/types";
import { formatMoney } from "@/lib/utils";

export function EnrollmentStatusView({ state, enrollment }: { state: AppState; enrollment: Enrollment }) {
  const { t: translate } = useTranslation();
  const learner = state.learners.find((l) => l.id === enrollment.learnerId)!;
  const cohort = state.cohorts.find((c) => c.id === enrollment.cohortId);
  const amount = `${formatMoney(enrollment.amountCents, enrollment.currency)} ${enrollment.currency}`;
  const [refreshing, setRefreshing] = React.useState(false);
  const [refreshMsg, setRefreshMsg] = React.useState<string | null>(null);
  const upcoming = cohort && enrollment.status === "confirmed" ? nextClass(state, cohort.id, cohortToday()) : undefined;

  async function refresh() {
    setRefreshing(true);
    setRefreshMsg(null);
    try {
      const s = await simulateRead(450);
      const e = s.enrollments.find((x) => x.id === enrollment.id);
      setRefreshMsg(
        `${translate("Checked {{date}}.", { date: formatDateTime(new Date().toISOString()) })} ${
          translate(e?.status === "confirmed" ? "Payment is confirmed." : e?.status === "pending" ? "Still waiting for payment confirmation." : "See the status above.")
        }`,
      );
    } catch (err) {
      setRefreshMsg(err instanceof ApiError ? translate(err.message) : translate("Couldn’t check the status. Try again."));
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="flex max-w-[860px] flex-col gap-6">
      <PageHeading eyebrow={translate("Enrollment {{reference}}", { reference: enrollment.reference })} description={cohort?.name}>
        {learner.displayName}
      </PageHeading>

      <section aria-labelledby="status-h" className="flex flex-col gap-4 rounded-[16px] border border-border bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="status-h" className="font-display text-xl font-semibold">
            {translate("Status")}
          </h2>
          <EnrollmentStatusBadge status={enrollment.status} />
        </div>

        {enrollment.status === "pending" ? (
          <>
            <Alert tone="warning" title={translate("Payment confirmation pending")}>
              {translate("Thank you. Your enrollment is saved. Send the transfer below, and the instructor will confirm it by hand. The classroom opens for both tracks as soon as that happens.")}
            </Alert>
            <PaymentInstructions enrollmentId={enrollment.id} reference={enrollment.reference} amount={amount} deadline={enrollment.paymentDeadline ? formatYmd(enrollment.paymentDeadline) : undefined} />
          </>
        ) : null}

        {enrollment.status === "needs_action" ? (
          <>
            <Alert tone="error" role="status" title={translate("The instructor needs something from you")}>
              {enrollment.issue}
            </Alert>
            <p className="text-[15px]">
              {translate("To resolve it, check the transfer details below, then message the teacher with the transfer date and reference. You can attach a screenshot of the transfer. The status updates here when it’s sorted.")}
            </p>
            <PaymentInstructions enrollmentId={enrollment.id} reference={enrollment.reference} amount={amount} />
          </>
        ) : null}

        {enrollment.status === "confirmed" ? (
          <>
            <Alert tone="success" title={translate("Enrollment confirmed")}>
              {enrollment.confirmedAt ? <>{translate("Payment confirmed {{when}}.", { when: formatDateTime(enrollment.confirmedAt) })} </> : null}
              {translate("Arabic and Qur’an are both open for {{displayName}}.", { displayName: learner.displayName })}
            </Alert>
            {upcoming ? (
              <p className="text-[15px]">
                <strong>{translate("Next class:")}</strong> {upcoming.title} — {formatSession(upcoming.date, upcoming.time)}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <EnterClassroomButton learner={learner} />
              <LinkButton href="/family/schedule" variant="secondary">
                {translate("View schedule")}
              </LinkButton>
            </div>
            <p className="text-sm text-muted-foreground">{translate("On another device? Create a classroom code from the family overview.")}</p>
          </>
        ) : null}

        {enrollment.status === "cancelled" ? <Alert tone="info">{translate("This enrollment was cancelled.")}</Alert> : null}

        {enrollment.status === "pending" || enrollment.status === "needs_action" ? (
          <LinkButton href={`/family/messages?enrollment=${enrollment.id}`} className="self-start">
            {translate("Message the teacher")}
          </LinkButton>
        ) : null}

        {enrollment.status !== "confirmed" ? (
          <div className="flex flex-col gap-2">
            <Button variant="secondary" onClick={refresh} pending={refreshing} pendingLabel={translate("Checking status…")} className="self-start">
              <RefreshCw aria-hidden="true" />{" "}{translate("Refresh status")}
            </Button>
            <p role="status" className="text-sm text-muted-foreground">
              {refreshMsg}
            </p>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="hist-h" className="flex flex-col gap-3">
        <h2 id="hist-h" className="font-display text-xl font-semibold">
          {translate("History")}
        </h2>
        <ol className="flex flex-col gap-2 border-s-2 border-border ps-4">
          {enrollment.history.map((h) => (
            <li key={h.at + h.label} className="text-[15px]">
              <span className="font-medium">{translate(h.label)}</span>
              <span className="text-muted-foreground"> · {formatDateTime(h.at)}</span>
            </li>
          ))}
        </ol>
      </section>
      <LinkButton href="/family" variant="ghost" className="self-start">
        {translate("← Back to overview")}
      </LinkButton>
    </div>
  );
}
