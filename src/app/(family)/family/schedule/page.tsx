"use client";

import { ExampleNotice } from "@/components/shared/example";
import { useFamily } from "@/components/shell/guard";
import { EmptyState, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { ScheduleList } from "@/components/shared/schedule-list";
import { PILOT } from "@/content/pilot";
import { cohortToday } from "@/lib/dates";
import { governingEnrollment, publishedLessons } from "@/lib/selectors";

export default function FamilySchedulePage() {
  useDocumentTitle("Schedule");
  const { state, family } = useFamily();
  const today = cohortToday();
  const confirmed = state.learners
    .filter((l) => l.familyId === family.id)
    .map((l) => ({ l, e: governingEnrollment(state, l.id) }))
    .filter((x) => x.e?.status === "confirmed" && x.e.cohortId);
  const cohortIds = Array.from(new Set(confirmed.map((x) => x.e!.cohortId!)));

  return (
    <>
      <PageHeading eyebrow="Family" description={`All times are cohort time, ${PILOT.timezoneLabel}. The same sessions appear in your child’s classroom.`}>
        Schedule
      </PageHeading>
      <ExampleNotice>
        <strong>Example schedule.</strong> Dates and class times are generated for this demo around today’s date. They are not
        a real timetable.
      </ExampleNotice>
      {cohortIds.length === 0 ? (
        <EmptyState title="No confirmed classes yet" action={<LinkButton href="/family">Back to overview</LinkButton>}>
          The schedule appears once an enrollment is confirmed.
        </EmptyState>
      ) : (
        cohortIds.map((cid) => {
          const cohort = state.cohorts.find((c) => c.id === cid)!;
          const names = confirmed.filter((x) => x.e!.cohortId === cid).map((x) => x.l.displayName).join(" and ");
          const lessons = publishedLessons(state, cid);
          const upcoming = lessons.filter((l) => l.date >= today || l.session === "open");
          const past = lessons.filter((l) => !(l.date >= today || l.session === "open"));
          return (
            <section key={cid} aria-labelledby={`c-${cid}`} className="flex flex-col gap-4">
              <div>
                <h2 id={`c-${cid}`} className="font-display text-xl font-semibold">
                  {cohort.name}
                </h2>
                <p className="text-muted-foreground">For {names}</p>
              </div>
              <h3 className="font-sans text-[15px] font-semibold uppercase tracking-wider text-muted-foreground">Upcoming</h3>
              {upcoming.length ? <ScheduleList lessons={upcoming} today={today} /> : <p className="text-muted-foreground">No upcoming sessions.</p>}
              <details className="group">
                <summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary">Completed sessions ({past.length})</summary>
                <div className="mt-3">
                  <ScheduleList lessons={past} today={today} />
                </div>
              </details>
            </section>
          );
        })
      )}
    </>
  );
}
