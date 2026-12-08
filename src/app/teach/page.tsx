"use client";

import Link from "next/link";
import { ArrowRight, BookOpenText, CalendarClock, ClipboardCheck, ReceiptText } from "lucide-react";
import { useTeacher } from "@/components/shell/guard";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { addDays, cohortToday, formatSession, formatYmd } from "@/lib/dates";
import { nextClass } from "@/lib/selectors";

export default function TeacherOverviewPage() {
  useDocumentTitle("Teacher overview");
  const { state, teacher } = useTeacher();
  const today = cohortToday();
  const cohortA = state.cohorts[0];
  const next = nextClass(state, cohortA.id, today);
  const toReview = state.attempts.filter((a) => a.status === "submitted");
  const pending = state.enrollments.filter((e) => e.status === "pending");
  const needsAction = state.enrollments.filter((e) => e.status === "needs_action");
  const scheduledDates = new Set(state.stories.filter((s) => s.cohortId === cohortA.id && (s.status === "scheduled" || s.status === "reviewed") && s.date).map((s) => s.date));
  let gap: string | undefined;
  for (let i = 0; i < 14; i++) {
    const d = addDays(today, i);
    if (d > cohortA.endDate) break;
    if (!scheduledDates.has(d)) {
      gap = d;
      break;
    }
  }

  const cards = [
    {
      Icon: CalendarClock,
      title: "Next class",
      value: next ? next.title : "Nothing scheduled",
      detail: next ? `${next.track === "arabic" ? "Arabic" : "Qur’an"} · ${formatSession(next.date, next.time)}` : "",
      href: `/teach/cohorts/${cohortA.id}?tab=timetable`,
      cta: "View schedule",
    },
    {
      Icon: ClipboardCheck,
      title: "Work to review",
      value: `${toReview.length} ${toReview.length === 1 ? "submission" : "submissions"} waiting`,
      detail: toReview.length ? "Oldest first. Each needs one next step." : "All caught up.",
      href: "/teach/reviews",
      cta: "Open review queue",
    },
    {
      Icon: ReceiptText,
      title: "Enrollments",
      value: `${pending.length} payment${pending.length === 1 ? "" : "s"} to verify`,
      detail: needsAction.length ? `${needsAction.length} waiting on a family correction` : "No corrections outstanding.",
      href: "/teach/enrollments?status=pending",
      cta: "Verify payments",
    },
    {
      Icon: BookOpenText,
      title: "Story schedule",
      value: gap ? `Next gap: ${formatYmd(gap, { weekday: "short", month: "short", day: "numeric" })}` : "No gaps in the next two weeks",
      detail: gap === today ? "Today has no story. Learners see “no new story today”." : "One story per cohort day.",
      href: "/teach/stories?view=calendar",
      cta: "Check upcoming dates",
    },
  ];

  return (
    <>
      <PageHeading eyebrow={formatYmd(today)} description="Your next class, work to review, payments to verify and the story schedule.">
        Overview
      </PageHeading>
      <p className="-mt-4 text-muted-foreground">Signed in as {teacher.name}</p>
      <div className="grid gap-5 md:grid-cols-2">
        {cards.map((c) => (
          <section key={c.title} aria-labelledby={`card-${c.title}`} className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <c.Icon className="size-5 text-russet" aria-hidden="true" />
              <h2 id={`card-${c.title}`} className="font-sans text-[16px] font-semibold">
                {c.title}
              </h2>
            </div>
            <p className="font-display text-[22px] font-semibold leading-tight">{c.value}</p>
            {c.detail ? <p className="text-[15px] text-muted-foreground">{c.detail}</p> : null}
            <Link href={c.href} className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-primary underline underline-offset-4">
              {c.cta} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </section>
        ))}
      </div>
      <section aria-labelledby="cohorts-h" className="flex flex-col gap-3">
        <h2 id="cohorts-h" className="font-display text-[22px] font-semibold">
          Open a cohort to see learners and classes
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {state.cohorts.map((c) => (
            <li key={c.id}>
              <Link href={`/teach/cohorts/${c.id}`} className="flex flex-col gap-1 rounded-[14px] border border-border bg-card p-4 hover:border-foreground/50">
                <span className="font-semibold">{c.name}</span>
                <span className="text-[15px] text-muted-foreground">{c.schedule}</span>
                <span className="flex gap-2">
                  <Badge tone={c.status === "open" ? "positive" : "warning"}>{c.status === "open" ? "Open" : "Full"}</Badge>
                  <Badge>{c.seatsTaken}/{c.capacity} places</Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
