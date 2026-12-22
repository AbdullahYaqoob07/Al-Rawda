"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { CalendarClock, GraduationCap, Plus } from "@/components/ui/icons";
import { useFamily } from "@/components/shell/guard";
import { EmptyState, EnrollmentStatusBadge, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { DiscardDraftButton } from "@/components/family/discard-draft";
import { ClassroomCodePanel, EnterClassroomButton, WeeklySummary } from "@/components/family/family-widgets";
import { GradeBadge, formatPct } from "@/components/grades/grade-ui";
import { reportsFor, standing } from "@/lib/grades";
import type { AppState } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cohortToday, formatSession, formatYmd } from "@/lib/dates";
import { governingEnrollment, nextClass } from "@/lib/selectors";
import { formatMoney } from "@/lib/utils";

const SELECTED_KEY = "alr:family:selected-learner";

export default function FamilyOverviewPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Family overview");
  const { state, family } = useFamily();
  const learners = state.learners.filter((l) => l.familyId === family.id);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  React.useEffect(() => {
    const saved = localStorage.getItem(SELECTED_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore parent-only preference after hydration
    if (saved) setSelectedId(saved);
  }, []);
  const learner = learners.find((l) => l.id === selectedId) ?? learners[0];
  const today = cohortToday();
  const drafts = state.enrollments.filter((e) => e.familyId === family.id && e.status === "draft");

  if (learners.length === 0) {
    return (
      <>
        <PageHeading description={translate("Add a learner to start an enrollment. One enrollment covers both Arabic and Qur’an.")}>
          {translate("Welcome")}
        </PageHeading>
        {drafts[0] ? (
          <Alert tone="info" title={translate("You have an unfinished enrollment")} action={<LinkButton href={`/family/enroll/${drafts[0].id}`} size="sm">{translate("Continue enrollment")}</LinkButton>} />
        ) : null}
        <EmptyState
          title={translate("No learners yet")}
          action={
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/family/enroll">
                <Plus aria-hidden="true" />{" "}{translate("Add a learner")}
              </LinkButton>
              <LinkButton href="/courses" variant="secondary">
                {translate("Explore courses")}
              </LinkButton>
            </div>
          }
        >
          {translate("The pilot is for children aged 8 to 12. You’ll only need a first name and an age band.")}
        </EmptyState>
      </>
    );
  }

  const enr = learner ? governingEnrollment(state, learner.id) : undefined;
  const cohort = enr?.cohortId ? state.cohorts.find((c) => c.id === enr.cohortId) : undefined;
  const upcoming = enr?.status === "confirmed" && cohort ? nextClass(state, cohort.id, today) : undefined;

  return (
    <>
      <PageHeading
        description={translate("Enrollment, payments, classroom access and progress reports for your children.")}
        actions={
          <LinkButton href="/family/enroll" variant="secondary">
            <Plus aria-hidden="true" />{" "}{translate("Enroll another learner")}
          </LinkButton>
        }
      >
        {family.adultName ? translate("Assalamu alaikum, {{name}}", { name: family.adultName.split(" ")[0] }) : translate("Family overview")}
      </PageHeading>

      {learners.length > 1 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-semibold">{translate("Learner")}</legend>
          <div className="flex flex-wrap gap-2">
            {learners.map((l) => {
              const e = governingEnrollment(state, l.id);
              return (
                <label
                  key={l.id}
                  className="flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-input bg-card px-4 has-[:checked]:border-primary has-[:checked]:bg-accent has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
                >
                  <input
                    type="radio"
                    name="learner"
                    className="sr-only"
                    checked={learner?.id === l.id}
                    onChange={() => {
                      setSelectedId(l.id);
                      localStorage.setItem(SELECTED_KEY, l.id);
                    }}
                  />
                  <span className="font-semibold">{l.displayName}</span>
                  {e ? <EnrollmentStatusBadge status={e.status} /> : <Badge>{translate("Not enrolled")}</Badge>}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {learner ? (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section aria-labelledby="enr-h" className="flex flex-col gap-4 card-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="enr-h" className="font-display text-xl font-semibold">
                {translate("{{name}}’s enrollment", { name: learner.displayName })}
              </h2>
              {enr ? <EnrollmentStatusBadge status={enr.status} /> : null}
            </div>
            {!enr ? (
              <>
                <p className="text-muted-foreground">{translate("{{name}} isn’t enrolled yet.", { name: learner.displayName })}</p>
                <LinkButton href={`/family/enroll?learner=${learner.id}`} className="self-start">{translate("Enroll {{name}}", { name: learner.displayName })}</LinkButton>
              </>
            ) : (
              <>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-[15px]">
                  <dt className="text-muted-foreground">{translate("Group")}</dt>
                  <dd>{cohort?.name ?? translate("Not chosen yet")}</dd>
                  <dt className="text-muted-foreground">{translate("Tracks")}</dt>
                  <dd>
                    {translate(enr.status === "confirmed" ? "Arabic and Qur’an, both open" : "Arabic and Qur’an, open once payment is confirmed")}
                  </dd>
                  <dt className="text-muted-foreground">{translate("Fee")}</dt>
                  <dd>
                    {formatMoney(enr.amountCents, enr.currency)} {enr.currency}
                  </dd>
                  <dt className="text-muted-foreground">{translate("Reference")}</dt>
                  <dd className="font-mono">{enr.reference}</dd>
                </dl>
                {enr.status === "draft" ? (
                  <div className="flex flex-wrap gap-3">
                    <LinkButton href={`/family/enroll/${enr.id}`}>{translate("Continue enrollment")}</LinkButton>
                    <DiscardDraftButton key={enr.id} enrollmentId={enr.id} name={learner.displayName} size="md" />
                  </div>
                ) : enr.status === "pending" ? (
                  <Alert tone="warning" title={translate("Payment confirmation pending")} action={<LinkButton href={`/family/enroll/${enr.id}`} size="sm">{translate("View payment instructions")}</LinkButton>}>
                    {enr.paymentDeadline ? translate("Please pay by {{date}}.", { date: formatYmd(enr.paymentDeadline) }) : null}{" "}{translate("The classroom opens when the instructor confirms payment.")}
                  </Alert>
                ) : enr.status === "needs_action" ? (
                  <Alert tone="error" role="status" title={translate("The instructor needs something from you")} action={<LinkButton href={`/family/enroll/${enr.id}`} size="sm">{translate("See what to do")}</LinkButton>}>
                    {enr.issue}
                  </Alert>
                ) : enr.status === "confirmed" ? (
                  <>
                    <Alert tone="success" title={translate("Confirmed. Both tracks are open.")}>
                      {enr.confirmedAt
                        ? translate("Confirmed {{date}}.", { date: formatYmd(enr.confirmedAt.slice(0, 10), { month: "long", day: "numeric" }) })
                        : translate("Confirmed")}
                    </Alert>
                    <div className="flex flex-wrap gap-3">
                      <EnterClassroomButton learner={learner} />
                      <LinkButton href="/family/schedule" variant="secondary">{translate("View schedule")}</LinkButton>
                    </div>
                    <ClassroomCodePanel state={state} learner={learner} />
                  </>
                ) : null}
              </>
            )}
          </section>

          <div className="flex flex-col gap-6">
            <section aria-labelledby="next-h" className="flex flex-col gap-3 card-surface p-4 sm:p-5">
              <h2 id="next-h" className="font-display text-xl font-semibold">
                {translate("Next class")}
              </h2>
              {upcoming ? (
                <div className="flex items-start gap-3">
                  <CalendarClock className="mt-0.5 size-6 text-russet" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">
                      <Badge tone="russet" className="me-2">{upcoming.track === "arabic" ? translate("Arabic") : translate("Qur’an")}</Badge>
                      {upcoming.title}
                    </p>
                    <p className="text-muted-foreground">{formatSession(upcoming.date, upcoming.time)}</p>
                    {upcoming.session === "open" ? <p className="mt-1 font-semibold text-primary">{translate("Join window is open now")}</p> : null}
                    {upcoming.session === "rescheduled" && upcoming.rescheduledFrom ? (
                      <p className="mt-1 text-sm">{translate("Moved from {{date}}", { date: formatSession(upcoming.rescheduledFrom.date, upcoming.rescheduledFrom.time) })}</p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  {enr?.status === "confirmed" ? translate("No upcoming classes scheduled.") : translate("Classes appear here once the enrollment is confirmed.")}
                </p>
              )}
              <Link href="/family/schedule" className="inline-flex min-h-11 items-center self-start text-[15px] font-medium text-primary underline underline-offset-4">
                {translate("Full schedule")}
              </Link>
              <p className="text-[14px] text-muted-foreground">{translate("Classes run on Google Meet. Your child joins from the classroom with the Join class button.")}</p>
            </section>
            {enr?.status === "confirmed" ? <FamilyGradesCard state={state} learnerId={learner.id} name={learner.displayName} /> : null}
            {enr?.status === "confirmed" ? <WeeklySummary key={learner.id} state={state} learner={learner} /> : null}
          </div>
        </div>
      ) : null}

      <section aria-labelledby="all-h" className="flex flex-col gap-3">
        <h2 id="all-h" className="font-display text-xl font-semibold">
          {translate("All enrollments")}
        </h2>
        <ul className="flex flex-col divide-y divide-border card-surface">
          {state.enrollments
            .filter((e) => e.familyId === family.id)
            .map((e) => {
              const l = state.learners.find((x) => x.id === e.learnerId);
              return (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex flex-col">
                    <span className="font-semibold">{l?.displayName ?? translate("Learner")}</span>
                    <span className="text-sm text-muted-foreground">
                      {e.reference} · {state.cohorts.find((c) => c.id === e.cohortId)?.name ?? translate("Group not chosen")}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <EnrollmentStatusBadge status={e.status} />
                    <Link href={`/family/enroll/${e.id}`} className="inline-flex min-h-11 items-center text-[15px] font-medium text-primary underline underline-offset-4">
                      {e.status === "draft" ? translate("Continue") : translate("Details")}
                      <span className="sr-only">{" "}{translate("for {{name}}", { name: l?.displayName ?? "" })}</span>
                    </Link>
                  </div>
                </li>
              );
            })}
        </ul>
      </section>
    </>
  );
}

function FamilyGradesCard({ state, learnerId, name }: { state: AppState; learnerId: string; name: string }) {
  const { t: translate } = useTranslation();
  const st = standing(state, learnerId);
  const latest = reportsFor(state, learnerId)[0];
  return (
    <section aria-labelledby="fg-h" className="lift flex flex-col gap-3 card-surface p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <GraduationCap className="size-5 text-russet" aria-hidden="true" />
        <h2 id="fg-h" className="font-display text-xl font-semibold">
          {translate("Grades")}
        </h2>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {(
          [
            ["Arabic", st.arabic.pct],
            ["Qur’an", st.quran.pct],
            ["Overall", st.overall],
          ] as const
        ).map(([label, v]) => (
          <div key={label} className="flex flex-col gap-1.5 rounded-[12px] bg-background/60 p-3">
            <span className="text-[13px] text-muted-foreground">{translate(label)}</span>
            <span className="font-display text-[22px] font-semibold leading-none tabular-nums">{formatPct(v)}</span>
            <GradeBadge pct={v} size="sm" showLabel={false} />
          </div>
        ))}
      </div>
      <p className="text-[14.5px] text-muted-foreground">
        {latest ? translate("Week {{number}} report published by {{teacher}}.", { number: latest.week, teacher: latest.teacher }) : translate("No weekly report for {{name}} yet.", { name })}
      </p>
      <Link href="/family/grades" className="inline-flex min-h-11 items-center self-start text-[15px] font-medium text-primary underline underline-offset-4">
        {translate("Reports and marks history")}
      </Link>
    </section>
  );
}
