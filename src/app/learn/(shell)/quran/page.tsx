"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { ArrowRight, Mic } from "@/components/ui/icons";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { LessonList, LessonStateBadge, StoryCard } from "@/components/learn/learn-cards";
import { Badge } from "@/components/ui/badge";
import { formatSession, formatYmd } from "@/lib/dates";
import { attemptsFor, currentLesson, nextClass, publishedLessons } from "@/lib/selectors";

export default function QuranTrackPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Qur’an");
  const { state, learner, cohort, progress, today } = useLearnerData();
  const lessons = publishedLessons(state, cohort.id, "quran");
  const cur = currentLesson(state, cohort.id, "quran", progress, today);
  const check = state.readingChecks.filter((r) => r.learnerId === learner.id).slice(-1)[0];
  const next = nextClass(state, cohort.id, today);
  const task = cur?.assignmentId ? state.assignments.find((a) => a.id === cur.assignmentId) : undefined;
  const taskAttempts = task ? attemptsFor(state, learner.id, task.id) : [];
  const lastAttempt = taskAttempts[taskAttempts.length - 1];

  return (
    <>
      <PageHeading eyebrow={translate("Track")} description={translate("Reading with your teacher, and a story for every day. They’re kept separate: stories are for enjoying, reading tasks get feedback.")}>
        {translate("Qur’an")}
      </PageHeading>

      <section aria-labelledby="reading-h" className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-5 sm:p-6">
        <h2 id="reading-h" className="font-display text-[24px] font-semibold">
          {translate("Your reading")}
        </h2>
        {check ? (
          <div className="rounded-[14px] bg-accent p-4">
            <p className="text-sm font-semibold text-primary">{translate("Your teacher’s next step ·")}{" "}{formatYmd(check.date, { month: "short", day: "numeric" })}</p>
            <p className="mt-1">{check.nextStep}</p>
          </div>
        ) : (
          <div className="rounded-[14px] bg-background/70 p-4">
            <p className="font-semibold">{translate("Your teacher will check where to start.")}</p>
            {next ? <p className="text-muted-foreground">{translate("Next meeting:")}{" "}{formatSession(next.date, next.time)}</p> : null}
          </div>
        )}
        {task ? (
          <div className="flex flex-col gap-2 rounded-[14px] border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{translate("Reading task:")}{" "}{task.title}</p>
              {lastAttempt ? (
                <Badge tone={lastAttempt.status === "reviewed" ? "positive" : "warning"}>
                  {lastAttempt.status === "reviewed" ? translate("Feedback ready") : translate("Waiting for feedback")}
                </Badge>
              ) : (
                <Badge tone="russet">{translate("To do")}</Badge>
              )}
            </div>
            <p className="text-[15px] text-muted-foreground">
              {translate("Your teacher listens in class.")}{" "}<Mic className="inline size-4" aria-hidden="true" />{" "}{translate("Recording at home is optional.")}
            </p>
            <Link href={`/learn/assignments/${task.id}`} className="inline-flex min-h-12 items-center gap-2 self-start rounded-[14px] bg-primary px-6 font-semibold text-white hover:bg-primary-hover">
              {translate("Open reading task")}{" "}<ArrowRight className="directional-icon size-5" aria-hidden="true" />
            </Link>
          </div>
        ) : null}
      </section>

      <StoryCard state={state} cohort={cohort} progress={progress} today={today} />
      <Link href="/learn/stories" className="-mt-4 inline-flex min-h-11 items-center self-start text-[15px] font-medium text-primary underline underline-offset-4">
        {translate("Story archive")}
      </Link>

      {cur ? (
        <section aria-labelledby="cur-h" className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <h2 id="cur-h" className="font-display text-[24px] font-semibold">
              {translate("Lessons")}
            </h2>
            <LessonStateBadge lesson={cur} progress={progress} today={today} />
          </div>
          <LessonList lessons={lessons} progress={progress} today={today} from="quran" />
        </section>
      ) : null}
      <Link href="/learn" className="self-start font-medium underline underline-offset-4">
        {translate("← Back to classroom")}
      </Link>
    </>
  );
}
