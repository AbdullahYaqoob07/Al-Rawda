"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { ViewTransition } from "react";
import Link from "next/link";
import { MessageSquareText } from "@/components/ui/icons";
import { AnimatedNumber, ScoreRing } from "@/components/shared/motion";
import { GradeBadge, Meter } from "@/components/grades/grade-ui";
import { MarksChart } from "@/components/grades/marks-chart";
import { ReportCardView } from "@/components/grades/report-card";
import { ArabicAware } from "@/components/learn/lesson-view";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/misc";
import { PILOT } from "@/content/pilot";
import { formatYmd } from "@/lib/dates";
import { attendance, gradeFor, KIND_LABEL, marksFor, pct, reportsFor, round, standing, TRACK_LABEL, weekOf, weeklyTrend } from "@/lib/grades";
import { progressOf, quranReviews, vocabCounts } from "@/lib/selectors";
import type { AppState, Cohort, Learner, Track } from "@/lib/types";
import { cn } from "@/lib/utils";

type Audience = "learner" | "family";

function Swap({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div className="flex flex-col gap-5">{children}</div>
    </ViewTransition>
  );
}

export function GradesView({ state, learner, cohort, today, audience }: { state: AppState; learner: Learner; cohort: Cohort; today: string; audience: Audience }) {
  const { t: translate } = useTranslation();
  const { values, set } = useUrlFilters(["view", "subject"] as const, `alr:grades:${audience}`);
  const view = values.view || "reports";
  return (
    <div className="flex flex-col gap-6">
      <GradesSummary state={state} learner={learner} cohort={cohort} today={today} />
      <Tabs value={view} onValueChange={(v) => set("view", v === "reports" ? "" : v)}>
        <TabsList aria-label={translate("Grades views")} className="no-print">
          <TabsTrigger value="reports">{translate("Report cards")}</TabsTrigger>
          <TabsTrigger value="history">{translate("Marks history")}</TabsTrigger>
          <TabsTrigger value="skills">{translate("Skills")}</TabsTrigger>
        </TabsList>
        <TabsContent value="reports">
          <Swap>
            <ReportsList state={state} learner={learner} cohort={cohort} today={today} audience={audience} />
          </Swap>
        </TabsContent>
        <TabsContent value="history">
          <Swap>
            <MarksHistory state={state} learner={learner} subject={values.subject} onSubject={(s) => set("subject", s)} />
          </Swap>
        </TabsContent>
        <TabsContent value="skills">
          <Swap>
            <SkillsPanel state={state} learner={learner} audience={audience} />
          </Swap>
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ---------------- Summary tiles ---------------- */

export function GradesSummary({ state, learner, cohort, today }: { state: AppState; learner: Learner; cohort: Cohort; today: string }) {
  const { t: translate } = useTranslation();
  const st = standing(state, learner.id);
  const att = attendance(state, learner.id, cohort.id, today);
  const g = st.overall === null ? null : gradeFor(st.overall);
  return (
    <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[1.25fr_1fr_1fr_1fr]">
      <section aria-labelledby="ov-h" className="flex items-center gap-5 rounded-[20px] border border-border bg-card p-5 sm:col-span-2 lg:col-span-3 xl:col-span-1">
        <ScoreRing pct={st.overall} size={112} stroke={9}>
          <span className="flex flex-col items-center leading-none">
            <span className="font-display text-[30px] font-semibold">{g ? g.letter : "–"}</span>
            <span className="mt-1 text-[13px] tabular-nums text-muted-foreground">
              {st.overall === null ? translate("No marks") : <AnimatedNumber value={st.overall} format={(n) => `${Math.round(n)}%`} />}
            </span>
          </span>
        </ScoreRing>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="ov-h" className="font-sans text-[13px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            {translate("Overall to date")}
          </h2>
          <p className="font-display text-[24px] font-semibold leading-tight">{g ? translate(g.label) : translate("Not graded yet")}</p>
          {g && translate(g.label) !== g.arabic ? (
            <p lang="ar" dir="rtl" className="self-start font-arabic text-[18px] text-muted-foreground">
              {g.arabic}
            </p>
          ) : null}
          <p className="text-[13.5px] text-muted-foreground">
            {translate(st.markCount === 1 ? "From 1 mark" : "From {{number}} marks", { number: st.markCount })}
          </p>
        </div>
      </section>
      {(["arabic", "quran"] as Track[]).map((t) => (
        <section key={t} aria-labelledby={`sum-${t}`} className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 id={`sum-${t}`} className="font-sans text-[15px] font-semibold">
              {translate(TRACK_LABEL[t])}
            </h2>
            <GradeBadge pct={st[t].pct} size="sm" showLabel={false} />
          </div>
          <p className="font-display text-[34px] font-semibold leading-none tabular-nums">
            {st[t].pct === null ? "–" : <AnimatedNumber value={st[t].pct!} format={(n) => `${Math.round(n)}%`} />}
          </p>
          <p className="text-[13.5px] text-muted-foreground">{st[t].pct === null ? translate("No marks yet") : translate(gradeFor(st[t].pct!).label)}</p>
        </section>
      ))}
      <section aria-labelledby="sum-att" className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5">
        <h2 id="sum-att" className="font-sans text-[15px] font-semibold">
          {translate("Attendance")}
        </h2>
        <p className="font-display text-[34px] font-semibold leading-none tabular-nums">
          {att.attended}
          <span className="text-[20px] text-muted-foreground">{" "}{translate("of {{total}}", { total: att.total })}</span>
        </p>
        <p className="text-[13.5px] text-muted-foreground">
          {[att.late ? translate("{{number}} late", { number: att.late }) : null, att.absent ? translate("{{number}} missed", { number: att.absent }) : null, att.excused ? translate("{{number}} excused", { number: att.excused }) : null].filter(Boolean).join(" · ") ||
            translate("Live classes so far")}
        </p>
      </section>
    </div>
  );
}

/* ---------------- Report cards ---------------- */

function ReportsList({ state, learner, cohort, today, audience }: { state: AppState; learner: Learner; cohort: Cohort; today: string; audience: Audience }) {
  const { t: translate } = useTranslation();
  const reports = reportsFor(state, learner.id);
  const currentWeek = weekOf(cohort.startDate, today, PILOT.weeks);
  const showDraft = !reports.some((r) => r.week === currentWeek) && today <= cohort.endDate;
  return (
    <>
      <p className="max-w-[70ch] text-muted-foreground">
        {audience === "family"
          ? translate("Your child’s teacher publishes a report at the end of each week. It shows the grade for each subject, how it was calculated, attendance and written comments.")
          : translate("Your teacher publishes a report at the end of each week with your grades and a comment for each subject.")}
      </p>
      <div className="stagger flex flex-col gap-4">
        {showDraft ? <ReportCardView state={state} learner={learner} cohort={cohort} week={currentWeek} today={today} /> : null}
        {reports.map((r, i) => (
          <ReportCardView key={r.id} state={state} learner={learner} cohort={cohort} week={r.week} report={r} today={today} defaultOpen={i === 0} />
        ))}
        {!reports.length && !showDraft ? <p className="text-muted-foreground">{translate("No reports have been published yet.")}</p> : null}
      </div>
    </>
  );
}

/* ---------------- Marks history ---------------- */

function MarksHistory({ state, learner, subject, onSubject }: { state: AppState; learner: Learner; subject: string; onSubject: (s: string) => void }) {
  const { t: translate } = useTranslation();
  const show: Track[] = subject === "arabic" ? ["arabic"] : subject === "quran" ? ["quran"] : ["arabic", "quran"];
  const trend = weeklyTrend(state, learner.id, PILOT.weeks);
  const lastWeekWithMarks = Math.max(1, ...trend.filter((t) => t.overall !== null).map((t) => t.week));
  const marks = marksFor(state, learner.id).filter((m) => show.includes(m.track));
  const weeks = Array.from(new Set(marks.map((m) => m.week))).sort((a, b) => b - a);
  const options = [
    { v: "", label: "Both subjects" },
    { v: "arabic", label: "Arabic" },
    { v: "quran", label: "Qur’an" },
  ];

  return (
    <>
      <div role="radiogroup" aria-label={translate("Subject")} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = (subject || "") === o.v;
          return (
            <button
              key={o.v || "all"}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onSubject(o.v)}
              className={cn(
                "min-h-10 rounded-full border px-4 text-[14.5px] font-semibold transition-[background-color,border-color,color] duration-[var(--dur-2)]",
                on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-foreground/50",
              )}
            >
              {translate(o.label)}
            </button>
          );
        })}
      </div>

      <section aria-labelledby="trend-h" className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5 sm:p-6">
        <h2 id="trend-h" className="font-display text-[22px] font-semibold">
          {translate("Grade by week")}
        </h2>
        <MarksChart data={trend.map(({ week, arabic, quran }) => ({ week, arabic, quran }))} show={show} totalWeeks={Math.max(lastWeekWithMarks, Math.min(PILOT.weeks, lastWeekWithMarks + 1))} />
      </section>

      <section aria-labelledby="marks-h" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="marks-h" className="font-display text-[22px] font-semibold">
            {translate("All marks")}
          </h2>
          <p className="text-[14px] text-muted-foreground">
            {marks.length} {marks.length === 1 ? translate("mark") : translate("marks")}{" "}{translate("· newest first")}
          </p>
        </div>
        {weeks.length === 0 ? <p className="text-muted-foreground">{translate("No marks yet. They appear here as soon as work is marked.")}</p> : null}
        {weeks.map((w) => {
          const list = marks.filter((m) => m.week === w).reverse();
          return (
            <div key={w} className="flex flex-col gap-2">
              <h3 className="font-sans text-[13px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{translate("Week")}{" "}{w}</h3>
              <ul className="stagger overflow-hidden rounded-[16px] border border-border bg-card">
                {list.map((m) => {
                  const p = pct(m);
                  return (
                    <li key={m.id} className="grid gap-x-4 gap-y-2 border-b border-border p-4 last:border-b-0 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:items-start">
                      <p className="text-[13.5px] text-muted-foreground">{formatYmd(m.date, { weekday: "short", month: "short", day: "numeric" })}</p>
                      <div className="flex min-w-0 flex-col gap-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">
                            <ArabicAware text={m.title} />
                          </span>
                        </p>
                        <p className="text-[13.5px] text-muted-foreground">
                          {translate(TRACK_LABEL[m.track])} · {translate(KIND_LABEL[m.kind])} · {translate(m.gradedBy)}
                        </p>
                        {m.comment ? (
                          <p className="mt-1 flex gap-2 text-[15px]">
                            <MessageSquareText className="mt-1 size-4 shrink-0 text-russet" aria-hidden="true" />
                            <span>
                              <ArabicAware text={m.comment} />
                            </span>
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                        <p className="font-display text-[20px] font-semibold tabular-nums">
                          {m.score}
                          <span className="text-[14px] text-muted-foreground">/{m.outOf}</span>
                        </p>
                        <GradeBadge pct={p} size="sm" showLabel={false} />
                        <span className="sr-only">{translate("{{percent}} percent", { percent: round(p) })}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>
    </>
  );
}

/* ---------------- Skills ---------------- */

function SkillsPanel({ state, learner, audience }: { state: AppState; learner: Learner; audience: Audience }) {
  const { t: translate } = useTranslation();
  const progress = progressOf(state, learner.id);
  const v = vocabCounts(progress);
  const q = quranReviews(state, learner.id);
  const storiesRead = Object.keys(progress.storiesRead).length;
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <section aria-labelledby="ar-h" className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-5 sm:p-6">
          <h2 id="ar-h" className="font-display text-[22px] font-semibold">
            {translate("Arabic vocabulary")}
          </h2>
          <div className="flex flex-col gap-2">
            <p>
              <strong className="text-[22px]">{v.practised}</strong>{" "}{translate("words practiced")}
            </p>
            <Meter value={(v.practised / 20) * 100} label={translate("Words practiced, out of about 20 in the pilot")} color="var(--series-arabic)" />
          </div>
          <div className="flex flex-col gap-2">
            <p>
              <strong className="text-[22px]">{v.independent}</strong>{" "}{translate("remembered on your own")}
            </p>
            <Meter value={(v.independent / 20) * 100} label={translate("Words remembered without a hint, out of about 20")} color="var(--series-arabic)" />
          </div>
          <p className="text-sm text-muted-foreground">
            {translate("Answers given with a hint count as practiced, not as remembered.")}
            {v.hintAssisted ? ` ${translate(v.hintAssisted === 1 ? "1 word comes up again for another try without help." : "{{number}} words come up again for another try without help.", { number: v.hintAssisted })}` : ""}
          </p>
        </section>
        <section aria-labelledby="qu-h" className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-5 sm:p-6">
          <h2 id="qu-h" className="font-display text-[22px] font-semibold">
            {translate("Qur’an reading")}
          </h2>
          <p>
            <strong className="text-[22px]">{q.count}</strong>{" "}{translate(q.count === 1 ? "reading assessment reviewed by the teacher" : "reading assessments reviewed by the teacher")}
          </p>
          <Meter value={(q.count / 4) * 100} label={translate("Reading assessments reviewed, out of 4 in the pilot")} color="var(--series-quran)" />
          {q.latestNextStep ? (
            <p className="rounded-[12px] bg-accent p-3 text-[15px]">
              <span className="font-semibold text-primary">{translate("Current focus:")}{" "}</span>
              {q.latestNextStep}
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">{translate("Daily stories read: {{storiesRead}}. Stories are for reading and discussion and are not graded.", { storiesRead })}</p>
        </section>
      </div>
      {audience === "learner" ? (
        <Link href="/learn/arabic" className="inline-flex min-h-11 items-center self-start text-[15px] font-medium text-primary underline underline-offset-4">
          {translate("Practice this week’s Arabic words")}
        </Link>
      ) : null}
    </>
  );
}
