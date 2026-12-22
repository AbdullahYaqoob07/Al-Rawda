"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FilePlus2, Plus } from "@/components/ui/icons";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { GradesSummary } from "@/components/grades/grades-view";
import { ReportCardView } from "@/components/grades/report-card";
import { MarkDialog, PublishReportDialog, TeacherMarksTable } from "@/components/teach/gradebook";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PILOT } from "@/content/pilot";
import { cohortToday, formatDateTime, formatYmd } from "@/lib/dates";
import { reportsFor, weekOf } from "@/lib/grades";
import { progressOf, quranReviews, vocabCounts } from "@/lib/selectors";
import type { Mark } from "@/lib/types";

export default function LearnerProgressPage() {
  const { t: translate } = useTranslation();
  const { id, learnerId } = useParams<{ id: string; learnerId: string }>();
  const { state, teacher } = useTeacher();
  const learner = state.learners.find((l) => l.id === learnerId);
  const cohort = state.cohorts.find((c) => c.id === id);
  const enrolled = state.enrollments.some((e) => e.learnerId === learnerId && e.cohortId === id && e.status === "confirmed");
  const [markOpen, setMarkOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Mark | undefined>(undefined);
  const [reportOpen, setReportOpen] = React.useState(false);
  const today = cohortToday();
  useDocumentTitle(learner ? "{{name}} · grades" : "Learner not found", { name: learner?.displayName });
  if (!learner || !cohort || !enrolled) {
    return (
      <AccessScreen tone="missing" title={translate("Learner not in this cohort")} actions={<LinkButton href={`/teach/cohorts/${id}`}>{translate("Back to cohort")}</LinkButton>}>
        <p>{translate("Check the roster for the right learner.")}</p>
      </AccessScreen>
    );
  }
  const p = progressOf(state, learner.id);
  const v = vocabCounts(p);
  const q = quranReviews(state, learner.id);
  const check = state.readingChecks.find((r) => r.learnerId === learner.id);
  const attempts = state.attempts.filter((a) => a.learnerId === learner.id);
  const reports = reportsFor(state, learner.id);
  const currentWeek = weekOf(cohort.startDate, today, PILOT.weeks);
  const currentPublished = reports.some((r) => r.week === currentWeek);

  return (
    <>
      <Link href={`/teach/cohorts/${id}?tab=gradebook`} className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        {translate("← Back to gradebook")}
      </Link>
      <PageHeading
        eyebrow={translate("Student record")}
        description={translate("Grades, reports and work for this student. The student and their family see the same grades and published reports.")}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(undefined);
                setMarkOpen(true);
              }}
            >
              <Plus aria-hidden="true" />{" "}{translate("Add a mark")}
            </Button>
            <Button onClick={() => setReportOpen(true)}>
              <FilePlus2 aria-hidden="true" /> {currentPublished ? translate("Update week {{currentWeek}} report", { currentWeek }) : translate("Publish week {{currentWeek}} report", { currentWeek })}
            </Button>
          </>
        }
      >
        {learner.displayName}
      </PageHeading>

      <GradesSummary state={state} learner={learner} cohort={cohort} today={today} />

      <section aria-labelledby="reports-h" className="flex flex-col gap-3">
        <h2 id="reports-h" className="font-display text-[24px] font-semibold">
          {translate("Weekly reports")}
        </h2>
        <div className="stagger flex flex-col gap-4">
          {!currentPublished ? <ReportCardView state={state} learner={learner} cohort={cohort} week={currentWeek} today={today} /> : null}
          {reports.map((r, i) => (
            <ReportCardView key={r.id} state={state} learner={learner} cohort={cohort} week={r.week} report={r} today={today} defaultOpen={i === 0 && currentPublished} />
          ))}
        </div>
      </section>

      <section aria-labelledby="marks-h" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="marks-h" className="font-display text-[24px] font-semibold">
            {translate("Marks")}
          </h2>
          <p className="text-[14px] text-muted-foreground">{translate("Homework marks come from Reviews. Practice quizzes are marked automatically.")}</p>
        </div>
        <TeacherMarksTable
          state={state}
          learner={learner}
          onEdit={(m) => {
            setEditing(m);
            setMarkOpen(true);
          }}
        />
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-5" aria-labelledby="ar">
          <h2 id="ar" className="font-display text-xl font-semibold">{translate("Arabic vocabulary")}</h2>
          <p>
            {translate("{{practised}} words practiced · {{independent}} recalled without help · {{hintAssisted}} with a hint only", { practised: v.practised, independent: v.independent, hintAssisted: v.hintAssisted })}
          </p>
        </section>
        <section className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-5" aria-labelledby="qu">
          <h2 id="qu" className="font-display text-xl font-semibold">{translate("Qur’an reading")}</h2>
          <p>{translate("{{number}} reading assessments", { number: q.count })}</p>
          {check ? (
            <div className="rounded-[12px] bg-background/70 p-3 text-[15px]">
              <p className="font-semibold">{translate("Placement reading ·")}{" "}{formatYmd(check.date, { month: "short", day: "numeric" })}</p>
              <p>{translate("Level (teacher only):")}{" "}{check.level}</p>
              <p>{translate("Shared with the student:")}{" "}{check.nextStep}</p>
            </div>
          ) : (
            <p className="text-muted-foreground">{translate("No placement reading recorded yet.")}</p>
          )}
          <p className="text-sm text-muted-foreground">{translate("{{number}} daily stories read (not graded)", { number: Object.keys(p.storiesRead).length })}</p>
        </section>
      </div>

      <section aria-labelledby="att" className="flex flex-col gap-3">
        <h2 id="att" className="font-display text-xl font-semibold">{translate("Submissions")}</h2>
        {attempts.length === 0 ? (
          <p className="text-muted-foreground">{translate("No submissions yet.")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {attempts.map((a) => (
              <li key={a.id}>
                <Link href={`/teach/reviews/${a.id}`} className="lift flex flex-col rounded-[14px] border border-border bg-card p-4 hover:border-foreground/50">
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    {translate("{{title}} · attempt {{number}}", { title: state.assignments.find((s) => s.id === a.assignmentId)?.title, number: a.number })}
                    <Badge tone={a.status === "reviewed" ? "positive" : "warning"}>{a.status === "reviewed" ? translate("Marked") : translate("To mark")}</Badge>
                  </span>
                  <span className="text-sm text-muted-foreground">{translate("Sent")}{" "}{formatDateTime(a.submittedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {markOpen ? (
        <MarkDialog
          key={editing?.id ?? "new"}
          state={state}
          learner={learner}
          cohort={cohort}
          teacher={teacher.name}
          mark={editing}
          today={today}
          open={markOpen}
          onOpenChange={setMarkOpen}
        />
      ) : null}
      {reportOpen ? (
        <PublishReportDialog state={state} learner={learner} cohort={cohort} teacher={teacher.name} defaultWeek={currentWeek} open={reportOpen} onOpenChange={setReportOpen} />
      ) : null}
    </>
  );
}
