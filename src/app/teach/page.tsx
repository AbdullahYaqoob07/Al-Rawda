"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { ArrowRight, BookOpenText, CalendarClock, ClipboardCheck, FileText, ReceiptText, Video } from "@/components/ui/icons";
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
import { ApiError } from "@/lib/store";
import { useNow } from "@/lib/use-now";

export default function TeacherOverviewPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Teacher overview");
  const { state, teacher } = useTeacher();
  const today = cohortToday();
  const now = useNow(30_000);
  const several = state.cohorts.length > 1;
  const cohortName = (id: string) => state.cohorts.find((c) => c.id === id)?.name.split("·")[0].trim() ?? "";
  // The earliest class in any cohort; one that is already open comes first.
  const next = state.cohorts
    .map((c) => nextClass(state, c.id, today))
    .filter((l) => l !== undefined)
    .sort((a, b) => Number(b.session === "open") - Number(a.session === "open") || (a.date + a.time).localeCompare(b.date + b.time))[0];
  const nextInfo = next ? joinInfo(next, now) : undefined;
  const confirmedIn = (cohortId: string) => state.enrollments.filter((e) => e.cohortId === cohortId && e.status === "confirmed").map((e) => e.learnerId);
  // Reports and stories matter for cohorts that have students in them.
  const taught = state.cohorts.filter((c) => c.startDate <= today && confirmedIn(c.id).length > 0);
  const reports = taught.map((c) => {
    const week = weekOf(c.startDate, today, PILOT.weeks);
    const learners = confirmedIn(c.id);
    return { cohort: c, week, total: learners.length, due: learners.filter((id) => !state.reports.some((r) => r.learnerId === id && r.week === week)).length };
  });
  const reportsDue = reports.reduce((n, r) => n + r.due, 0);
  const reportsTotal = reports.reduce((n, r) => n + r.total, 0);
  const reportsAt = reports.find((r) => r.due) ?? reports[0];
  const toReview = state.attempts.filter((a) => a.status === "submitted");
  const pending = state.enrollments.filter((e) => e.status === "pending");
  const needsAction = state.enrollments.filter((e) => e.status === "needs_action");
  let gap: { date: string; cohortId: string } | undefined;
  for (const c of taught) {
    const covered = new Set(state.stories.filter((s) => s.cohortId === c.id && s.status !== "draft" && s.date).map((s) => s.date));
    for (let i = 0; i < 14; i++) {
      const d = addDays(today, i);
      if (d > c.endDate || (gap && d >= gap.date)) break;
      if (!covered.has(d)) {
        gap = { date: d, cohortId: c.id };
        break;
      }
    }
  }

  const cards = [
    {
      Icon: CalendarClock,
      title: translate("Next class"),
      value: next ? next.title : translate("Nothing scheduled"),
      detail: next ? `${translate(next.track === "arabic" ? "Arabic" : "Qur’an")} · ${formatSession(next.date, next.time)}${several ? ` · ${cohortName(next.cohortId)}` : ""}${nextInfo && nextInfo.status === "upcoming" ? ` · ${translate("starts {{when}}", { when: relativeUntil(nextInfo.startsAt, now) })}` : ""}` : "",
      href: next ? `/teach/cohorts/${next.cohortId}?tab=timetable` : "/teach/cohorts",
      cta: translate("Timetable and Meet links"),
    },
    {
      Icon: ClipboardCheck,
      title: translate("Work to mark"),
      value: translate(toReview.length === 1 ? "{{count}} submission waiting" : "{{count}} submissions waiting", { count: toReview.length }),
      detail: translate(toReview.length ? "Oldest first. Each needs a mark and one next step." : "All caught up."),
      href: "/teach/reviews",
      cta: translate("Open review queue"),
    },
    {
      Icon: FileText,
      title: reports.length === 1 ? translate("Week {{number}} reports", { number: reports[0].week }) : translate("Weekly reports"),
      value: reportsDue ? translate("{{remaining}} of {{total}} still to publish", { remaining: reportsDue, total: reportsTotal }) : translate(reportsTotal ? "All published" : "None due yet"),
      detail: translate("Families see the report as soon as you publish it."),
      href: reportsAt ? `/teach/cohorts/${reportsAt.cohort.id}?tab=gradebook` : "/teach/cohorts",
      cta: translate("Open gradebook"),
    },
    {
      Icon: ReceiptText,
      title: translate("Enrollments"),
      value: translate(pending.length === 1 ? "{{count}} payment to verify" : "{{count}} payments to verify", { count: pending.length }),
      detail: needsAction.length ? translate("{{count}} waiting on a family correction", { count: needsAction.length }) : translate("No corrections outstanding."),
      href: "/teach/enrollments?status=pending",
      cta: translate("Verify payments"),
    },
    {
      Icon: BookOpenText,
      title: translate("Story schedule"),
      value: gap ? translate("Next gap: {{date}}", { date: formatYmd(gap.date, { weekday: "short", month: "short", day: "numeric" }) }) : translate("No gaps in the next two weeks"),
      detail: `${gap && several ? `${cohortName(gap.cohortId)} · ` : ""}${translate(gap?.date === today ? "Today has no story. Learners see “no new story today”." : "One story per cohort day.")}`,
      href: `/teach/stories?view=calendar${gap ? `&cohort=${gap.cohortId}` : ""}`,
      cta: translate("Check upcoming dates"),
    },
  ];

  return (
    <>
      <PageHeading eyebrow={formatYmd(today)} description={translate("Today’s classes, marking, weekly reports, payments and the story schedule.")}>
        {translate("Overview")}
      </PageHeading>
      <p className="-mt-4 text-muted-foreground">{translate("Signed in as {{name}}", { name: teacher.name })}</p>
      <div className="stagger grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((c, i) => (
          <section key={c.title} aria-labelledby={`card-${c.title}`} className="lift flex flex-col gap-3 card-surface p-5">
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
                    try {
                      if (next.session !== "open") await setLessonSession(next.id, "open");
                      toast.success(translate("Class started. Students can join now."));
                    } catch (e) {
                      toast.error(translate(e instanceof ApiError ? e.message : "Couldn’t update. Try again."));
                    }
                  }}
                >
                  <Video aria-hidden="true" /> {nextInfo?.status === "live" ? translate("Open Meet") : translate("Start class")}
                </Button>
              ) : null}
              <Link href={c.href} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline underline-offset-4">
                {c.cta} <ArrowRight className="directional-icon size-4" aria-hidden="true" />
              </Link>
            </div>
          </section>
        ))}
      </div>
      <section aria-labelledby="cohorts-h" className="flex flex-col gap-3">
        <h2 id="cohorts-h" className="font-display text-[22px] font-semibold">
          {translate("Open a cohort to see learners and classes")}
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {state.cohorts.map((c) => (
            <li key={c.id}>
              <Link href={`/teach/cohorts/${c.id}`} className="flex flex-col gap-1 card-surface p-4 hover:border-foreground/50">
                <span className="font-semibold">{c.name}</span>
                <span className="text-[15px] text-muted-foreground">{translate(c.schedule)}</span>
                <span className="text-[14px] text-muted-foreground">
                  {translate("{{taken}} of {{capacity}} places taken", { taken: c.seatsTaken, capacity: c.capacity })} ·{" "}
                  <span className={c.status === "open" ? "text-primary" : "text-warning-fg"}>{c.status === "open" ? translate("Open") : translate("Full")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
