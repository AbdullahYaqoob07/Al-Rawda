"use client";

import Link from "next/link";
import { ArrowRight, BookOpenText, CalendarClock, ClipboardCheck, FileText, ReceiptText, Video } from "lucide-react";
import { toast } from "sonner";
import { useTeacher } from "@/components/shell/guard";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { PILOT } from "@/content/pilot";
import { setLessonSession } from "@/lib/actions";
import { addDays, cohortToday, formatSession, formatYmd } from "@/lib/dates";
import { weekOf } from "@/lib/grades";
import { joinInfo, relativeUntil } from "@/lib/schedule";
import { nextClass } from "@/lib/selectors";
import { useNow } from "@/lib/use-now";

export default function TeacherOverviewPage() {
  useDocumentTitle("Teacher overview");
  const { state, teacher } = useTeacher();
  const today = cohortToday();
  const cohortA = state.cohorts[0];
  const now = useNow(30_000);
  const next = nextClass(state, cohortA.id, today);
  const nextInfo = next ? joinInfo(next, now) : undefined;
  const week = weekOf(cohortA.startDate, today, PILOT.weeks);
  const confirmed = state.enrollments.filter((e) => e.cohortId === cohortA.id && e.status === "confirmed").map((e) => e.learnerId);
  const reportsDue = confirmed.filter((id) => !state.reports.some((r) => r.learnerId === id && r.week === week));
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
      detail: next ? `${next.track === "arabic" ? "Arabic" : "Qur’an"} · ${formatSession(next.date, next.time)}${nextInfo && nextInfo.status === "upcoming" ? ` · starts ${relativeUntil(nextInfo.startsAt, now)}` : ""}` : "",
      href: `/teach/cohorts/${cohortA.id}?tab=timetable`,
      cta: "Timetable and Meet links",
    },
    {
      Icon: ClipboardCheck,
      title: "Work to mark",
      value: `${toReview.length} ${toReview.length === 1 ? "submission" : "submissions"} waiting`,
      detail: toReview.length ? "Oldest first. Each needs a mark and one next step." : "All caught up.",
      href: "/teach/reviews",
      cta: "Open review queue",
    },
    {
      Icon: FileText,
      title: `Week ${week} reports`,
      value: reportsDue.length ? `${reportsDue.length} of ${confirmed.length} still to publish` : "All published",
      detail: "Families see the report as soon as you publish it.",
      href: `/teach/cohorts/${cohortA.id}?tab=gradebook`,
      cta: "Open gradebook",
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
      <PageHeading eyebrow={formatYmd(today)} description="Today’s classes, marking, weekly reports, payments and the story schedule.">
        Overview
      </PageHeading>
      <p className="-mt-4 text-muted-foreground">Signed in as {teacher.name}</p>
      <div className="stagger grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((c, i) => (
          <section key={c.title} aria-labelledby={`card-${c.title}`} className="lift flex flex-col gap-3 rounded-[18px] border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <c.Icon className="size-5 text-russet" aria-hidden="true" />
              <h2 id={`card-${c.title}`} className="font-sans text-[16px] font-semibold">
                {c.title}
              </h2>
            </div>
            <p className="font-display text-[22px] font-semibold leading-tight">{c.value}</p>
            {c.detail ? <p className="text-[15px] text-muted-foreground">{c.detail}</p> : null}
            <div className="mt-auto flex flex-wrap items-center gap-3">
              {i === 0 && next ? (
                <Button
                  size="sm"
                  onClick={async () => {
                    const win = window.open(next.meetingUrl, "_blank");
                    if (win) win.opener = null;
                    if (next.session !== "open") await setLessonSession(next.id, "open");
                    toast.success("Class started. Students can join now.");
                  }}
                >
                  <Video aria-hidden="true" /> {nextInfo?.status === "live" ? "Open Meet" : "Start class"}
                </Button>
              ) : null}
              <Link href={c.href} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline underline-offset-4">
                {c.cta} <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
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
                <span className="text-[14px] text-muted-foreground">
                  {c.seatsTaken} of {c.capacity} places taken ·{" "}
                  <span className={c.status === "open" ? "text-primary" : "text-warning-fg"}>{c.status === "open" ? "Open" : "Full"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
