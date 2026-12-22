"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { LessonList, LessonStateBadge } from "@/components/learn/learn-cards";
import { ProgressBar } from "@/components/ui/misc";
import { formatSession } from "@/lib/dates";
import { currentLesson, publishedLessons, vocabCounts } from "@/lib/selectors";

export default function ArabicTrackPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Arabic");
  const { state, cohort, progress, today } = useLearnerData();
  const lessons = publishedLessons(state, cohort.id, "arabic");
  const cur = currentLesson(state, cohort.id, "arabic", progress, today);
  const v = vocabCounts(progress);
  const curWeek = cur?.week ?? 1;
  const earlier = lessons.filter((l) => l.week < curWeek);
  const laterOrNow = lessons.filter((l) => l.week >= curWeek && l.id !== cur?.id);
  const practice = cur?.practiceId ? state.practices.find((p) => p.id === cur.practiceId) : undefined;
  const pp = practice ? progress.practice[practice.id] : undefined;

  return (
    <>
      <PageHeading eyebrow={translate("Track")} description={translate("Vocabulary, sounds and short sentences, with practice for the days between classes.")}>
        {translate("Arabic")}
      </PageHeading>
      {cur ? (
        <section aria-labelledby="cur-h" className="flex flex-col gap-4 rounded-[18px] border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">{translate("Current lesson · Week {{week}}", { week: cur.week })}</p>
            <LessonStateBadge lesson={cur} progress={progress} today={today} />
          </div>
          <h2 id="cur-h" className="font-display text-[26px] font-semibold leading-tight">
            {cur.title}
          </h2>
          <p className="text-muted-foreground">{cur.objective}</p>
          <p className="text-[15px]">{formatSession(cur.date, cur.time)}</p>
          <div className="flex flex-wrap gap-3">
            <Link href={`/learn/lessons/${cur.id}?from=arabic`} className="inline-flex min-h-12 items-center gap-2 rounded-[14px] bg-primary px-6 font-semibold text-white hover:bg-primary-hover">
              {translate("Open lesson")}{" "}<ArrowRight className="directional-icon size-5" aria-hidden="true" />
            </Link>
            {practice ? (
              <Link href={`/learn/practice/${practice.id}`} className="inline-flex min-h-12 items-center rounded-[14px] border-[1.5px] border-foreground/70 px-6 font-semibold hover:bg-background">
                {pp?.completed ? translate("Practice again") : pp && Object.keys(pp.answers).length ? translate("Continue practice (question {{number}})", { number: pp.currentIndex + 1 }) : translate("Start practice")}
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="words-h" className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5">
        <h2 id="words-h" className="font-sans text-[16px] font-semibold">
          {translate("Your words")}
        </h2>
        <p>
          {translate("{{practised}} practiced · {{independent}} remembered on your own", { practised: v.practised, independent: v.independent })}
        </p>
        <ProgressBar value={v.independent} max={Math.max(v.practised, 1)} label={translate("Words remembered on your own")} />
        <Link href="/learn/progress" className="inline-flex min-h-11 items-center self-start text-[15px] font-medium text-primary underline underline-offset-4">
          {translate("See all progress")}
        </Link>
      </section>

      <section aria-labelledby="all-h" className="flex flex-col gap-3">
        <h2 id="all-h" className="font-display text-[24px] font-semibold">
          {translate("Lessons")}
        </h2>
        {earlier.length ? (
          <details className="rounded-[14px] border border-border bg-card/60 px-4">
            <summary className="min-h-12 cursor-pointer py-3 font-semibold">{translate("Previous weeks ({{number}})", { number: earlier.length })}</summary>
            <div className="pb-4">
              <LessonList lessons={earlier} progress={progress} today={today} from="arabic" />
            </div>
          </details>
        ) : null}
        <LessonList lessons={cur ? [cur, ...laterOrNow] : laterOrNow} progress={progress} today={today} from="arabic" />
      </section>
      <Link href="/learn" className="self-start font-medium underline underline-offset-4">
        {translate("← Back to classroom")}
      </Link>
    </>
  );
}
