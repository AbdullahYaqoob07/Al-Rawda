"use client";

import { ExampleTag } from "@/components/shared/example";
import * as React from "react";
import Link from "next/link";
import { CalendarClock, Plus } from "lucide-react";
import { useFamily } from "@/components/shell/guard";
import { EmptyState, EnrollmentStatusBadge, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { ClassroomCodePanel, EnterClassroomButton, WeeklySummary } from "@/components/family/family-widgets";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cohortToday, formatSession, formatYmd } from "@/lib/dates";
import { governingEnrollment, nextClass } from "@/lib/selectors";
import { formatMoney } from "@/lib/utils";

const SELECTED_KEY = "alr:family:selected-learner";

export default function FamilyOverviewPage() {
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
        <PageHeading eyebrow="Family" description="Add a learner to start an enrollment. One enrollment covers both Arabic and Qur’an.">
          Welcome
        </PageHeading>
        {drafts[0] ? (
          <Alert tone="info" title="You have an unfinished enrollment" action={<LinkButton href={`/family/enroll/${drafts[0].id}`} size="sm">Continue enrollment</LinkButton>} />
        ) : null}
        <EmptyState
          title="No learners yet"
          action={
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/family/enroll">
                <Plus aria-hidden="true" /> Add a learner
              </LinkButton>
              <LinkButton href="/courses" variant="secondary">
                Explore courses
              </LinkButton>
            </div>
          }
        >
          The pilot is for children aged 8 to 12. You’ll only need a first name and an age band.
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
        eyebrow="Family"
        description="Enrollment status and the next decision for each learner come first. Payment and settings stay here, outside the classroom."
        actions={
          <LinkButton href="/family/enroll" variant="secondary">
            <Plus aria-hidden="true" /> Enroll another learner
          </LinkButton>
        }
      >
        {family.adultName ? `Assalamu alaikum, ${family.adultName.split(" ")[0]}` : "Family overview"}
      </PageHeading>

      {learners.length > 1 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[15px] font-semibold">Learner</legend>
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
                  {e ? <EnrollmentStatusBadge status={e.status} /> : <Badge>Not enrolled</Badge>}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {learner ? (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section aria-labelledby="enr-h" className="flex flex-col gap-4 rounded-[16px] border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="enr-h" className="font-display text-xl font-semibold">
                {learner.displayName}’s enrollment
              </h2>
              {enr ? <EnrollmentStatusBadge status={enr.status} /> : null}
            </div>
            {!enr ? (
              <>
                <p className="text-muted-foreground">{learner.displayName} isn’t enrolled yet.</p>
                <LinkButton href="/family/enroll" className="self-start">Enroll {learner.displayName}</LinkButton>
              </>
            ) : (
              <>
                <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-[15px]">
                  <dt className="text-muted-foreground">Group</dt>
                  <dd>{cohort?.name ?? "Not chosen yet"}</dd>
                  <dt className="text-muted-foreground">Tracks</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    <Badge tone={enr.status === "confirmed" ? "positive" : "neutral"}>Arabic</Badge>
                    <Badge tone={enr.status === "confirmed" ? "positive" : "neutral"}>Qur’an</Badge>
                    {enr.status !== "confirmed" ? <span className="text-sm text-muted-foreground">open when confirmed</span> : null}
                  </dd>
                  <dt className="text-muted-foreground">Fee</dt>
                  <dd>
                    {formatMoney(enr.amountCents, enr.currency)} {enr.currency}
                    <ExampleTag />
                  </dd>
                  <dt className="text-muted-foreground">Reference</dt>
                  <dd className="font-mono">{enr.reference}</dd>
                </dl>
                {enr.status === "draft" ? (
                  <LinkButton href={`/family/enroll/${enr.id}`} className="self-start">Continue enrollment</LinkButton>
                ) : enr.status === "pending" ? (
                  <Alert tone="warning" title="Payment confirmation pending" action={<LinkButton href={`/family/enroll/${enr.id}`} size="sm">View payment instructions</LinkButton>}>
                    {enr.paymentDeadline ? `Please pay by ${formatYmd(enr.paymentDeadline)}.` : null} The classroom opens when the
                    instructor confirms payment.
                  </Alert>
                ) : enr.status === "needs_action" ? (
                  <Alert tone="error" role="status" title="The instructor needs something from you" action={<LinkButton href={`/family/enroll/${enr.id}`} size="sm">See what to do</LinkButton>}>
                    {enr.issue}
                  </Alert>
                ) : enr.status === "confirmed" ? (
                  <>
                    <Alert tone="success" title="Confirmed. Both tracks are open.">
                      Confirmed {enr.confirmedAt ? new Date(enr.confirmedAt).toLocaleDateString("en-US", { month: "long", day: "numeric" }) : ""}.
                    </Alert>
                    <div className="flex flex-wrap gap-3">
                      <EnterClassroomButton learner={learner} />
                      <LinkButton href="/family/schedule" variant="secondary">View schedule</LinkButton>
                    </div>
                    <ClassroomCodePanel state={state} learner={learner} />
                  </>
                ) : null}
              </>
            )}
          </section>

          <div className="flex flex-col gap-6">
            <section aria-labelledby="next-h" className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5 sm:p-6">
              <h2 id="next-h" className="font-display text-xl font-semibold">
                Next class
              </h2>
              {upcoming ? (
                <div className="flex items-start gap-3">
                  <CalendarClock className="mt-0.5 size-6 text-russet" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">
                      <Badge tone="russet" className="me-2">{upcoming.track === "arabic" ? "Arabic" : "Qur’an"}</Badge>
                      {upcoming.title}
                    </p>
                    <p className="text-muted-foreground">{formatSession(upcoming.date, upcoming.time)}</p>
                    {upcoming.session === "open" ? <p className="mt-1 font-semibold text-primary">Join window is open now</p> : null}
                    {upcoming.session === "rescheduled" && upcoming.rescheduledFrom ? (
                      <p className="mt-1 text-sm">Moved from {formatSession(upcoming.rescheduledFrom.date, upcoming.rescheduledFrom.time)}</p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  {enr?.status === "confirmed" ? "No upcoming classes scheduled." : "Classes appear here once the enrollment is confirmed."}
                </p>
              )}
              <Link href="/family/schedule" className="self-start text-[15px] font-medium text-primary underline underline-offset-4">
                Full schedule
              </Link>
            </section>
            {enr?.status === "confirmed" ? <WeeklySummary key={learner.id} state={state} learner={learner} /> : null}
          </div>
        </div>
      ) : null}

      <section aria-labelledby="all-h" className="flex flex-col gap-3">
        <h2 id="all-h" className="font-display text-xl font-semibold">
          All enrollments
        </h2>
        <ul className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-card">
          {state.enrollments
            .filter((e) => e.familyId === family.id)
            .map((e) => {
              const l = state.learners.find((x) => x.id === e.learnerId);
              return (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex flex-col">
                    <span className="font-semibold">{l?.displayName ?? "Learner"}</span>
                    <span className="text-sm text-muted-foreground">
                      {e.reference} · {state.cohorts.find((c) => c.id === e.cohortId)?.name ?? "Group not chosen"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <EnrollmentStatusBadge status={e.status} />
                    <Link href={`/family/enroll/${e.id}`} className="inline-flex min-h-11 items-center text-[15px] font-medium text-primary underline underline-offset-4">
                      {e.status === "draft" ? "Continue" : "Details"}
                      <span className="sr-only"> for {l?.displayName}</span>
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
