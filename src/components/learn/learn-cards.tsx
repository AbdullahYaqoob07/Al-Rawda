"use client";

import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarClock, GraduationCap, Headphones, MessageSquareText } from "@/components/ui/icons";
import { TrackIconTile } from "@/components/brand/track-icons";
import { GradeBadge, formatPct } from "@/components/grades/grade-ui";
import { featuredClass } from "@/components/learn/class-schedule";
import { JoinClassButton } from "@/components/shared/join-class";
import { Badge } from "@/components/ui/badge";
import { formatSession, formatYmd } from "@/lib/dates";
import { gradeFor, marksFor, pct, standing, TRACK_LABEL } from "@/lib/grades";
import { canJoin, joinInfo, relativeUntil } from "@/lib/schedule";
import {
  assignmentOpen,
  attemptsFor,
  currentLesson,
  feedbackReady,
  lessonLearnerState,
  publishedLessons,
  storyToday,
  vocabCounts,
} from "@/lib/selectors";
import type { AppState, Cohort, LearnerProgress, Lesson, Track } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface PrimaryAction {
  kind: "join" | "resume" | "task" | "story" | "track";
  eyebrow: string;
  title: string;
  detail: string;
  href: string;
  cta: string;
  lesson?: Lesson;
}

/** Spec 08: join live class > resume unfinished > next assigned task > current track or story. */
export function getPrimaryAction(translate: TFunction, state: AppState, learnerId: string, cohort: Cohort, progress: LearnerProgress, today: string, now: Date = new Date()): PrimaryAction {
  const lessons = publishedLessons(state, cohort.id);
  const live = lessons.find((l) => canJoin(joinInfo(l, now)));
  if (live) {
    const info = joinInfo(live, now);
    return {
      kind: "join",
      eyebrow: translate(info.status === "live" ? "Live now" : "Starting soon"),
      title: live.title,
      detail: translate(
        info.status === "live" ? "Your {{track}} class has started. It opens in Google Meet." : "Your {{track}} class starts {{relative}}. It opens in Google Meet.",
        { track: translate(TRACK_LABEL[live.track]), relative: relativeUntil(info.startsAt, now) },
      ),
      href: "/learn/schedule",
      cta: translate("Join class"),
      lesson: live,
    };
  }
  for (const l of lessons) {
    if (!l.practiceId) continue;
    const pp = progress.practice[l.practiceId];
    const practice = state.practices.find((p) => p.id === l.practiceId);
    if (pp && !pp.completed && practice && Object.keys(pp.answers).length > 0) {
      return {
        kind: "resume",
        eyebrow: translate("Continue Arabic"),
        title: practice.title,
        detail: translate("Question {{current}} of {{total}}. You’ll start where you stopped.", { current: pp.currentIndex + 1, total: practice.questions.length }),
        href: `/learn/practice/${practice.id}`,
        cta: translate("Continue practice"),
      };
    }
  }
  for (const l of lessons) {
    if (!l.assignmentId || !assignmentOpen(state, l.assignmentId, cohort.id, today)) continue;
    const asg = state.assignments.find((a) => a.id === l.assignmentId);
    const attempts = attemptsFor(state, learnerId, l.assignmentId);
    if (asg && attempts.length === 0) {
      return {
        kind: "task",
        eyebrow: translate(asg.track === "arabic" ? "Arabic assignment" : "Qur’an task"),
        title: asg.title,
        detail: asg.dueDate ? translate("Due {{date}}.", { date: formatYmd(asg.dueDate) }) : translate("Ready when you are."),
        href: `/learn/assignments/${asg.id}`,
        cta: translate("Open assignment"),
      };
    }
  }
  for (const l of lessons) {
    if (!l.practiceId || l.date > today) continue;
    const pp = progress.practice[l.practiceId];
    const practice = state.practices.find((p) => p.id === l.practiceId);
    if (practice && !pp?.completed) {
      return { kind: "task", eyebrow: translate("Arabic practice"), title: practice.title, detail: translate("{{count}} short questions.", { count: practice.questions.length }), href: `/learn/practice/${practice.id}`, cta: translate("Start practice") };
    }
  }
  const story = storyToday(state, cohort.id, today);
  if (story && !progress.storiesRead[story.id]) {
    return { kind: "story", eyebrow: translate("Today’s Qur’an story"), title: story.title, detail: translate("A short story to read, and one question to think about."), href: "/learn/stories/today", cta: translate("Read today’s story") };
  }
  const cur = currentLesson(state, cohort.id, "arabic", progress, today);
  return { kind: "track", eyebrow: translate("Arabic"), title: cur?.title ?? translate("Arabic"), detail: translate("Look back at this week’s lesson."), href: "/learn/arabic", cta: translate("Open Arabic") };
}

export function PrimaryActionCard({ action, learnerId, now }: { action: PrimaryAction; learnerId: string; now: Date }) {
  return (
    <section aria-labelledby="primary-h" className="rise-in relative overflow-hidden rounded-xl bg-primary p-5 text-primary-foreground sm:p-6">
      <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute -right-10 -top-10 size-56 opacity-[0.12]">
        <circle cx="100" cy="100" r="90" fill="none" stroke="#fff" strokeWidth="2" />
        <circle cx="100" cy="100" r="60" fill="none" stroke="#fff" strokeWidth="2" />
        <circle cx="100" cy="100" r="30" fill="none" stroke="#fff" strokeWidth="2" />
      </svg>
      <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#cfe0d2]">{action.eyebrow}</p>
      <h2 id="primary-h" className="mt-1 font-display text-[28px] font-semibold leading-tight text-white sm:text-[34px]">
        {action.title}
      </h2>
      <p className="mt-2 max-w-[52ch] text-[#e2ece4]">{action.detail}</p>
      {action.kind === "join" && action.lesson ? (
        <JoinClassButton lesson={action.lesson} learnerId={learnerId} now={now} size="lg" tone="inverse" showStatus={false} className="mt-5 items-start" />
      ) : (
        <Link
          href={action.href}
          className="group mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[17px] font-semibold text-primary transition-[background-color,transform] duration-[var(--dur-2)] hover:bg-[#f1f6f1] active:scale-[0.98] focus-visible:outline-white"
        >
          {action.cta} <ArrowRight className="directional-icon size-5 transition-transform duration-[var(--dur-2)] group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

export function UpcomingClassCard({ state, cohort, learnerId, now }: { state: AppState; cohort: Cohort; learnerId: string; now: Date }) {
  const { t: translate } = useTranslation();
  const l = featuredClass(state, cohort.id, now);
  return (
    <section aria-labelledby="up-h" className="lift flex flex-col gap-3 card-surface p-5">
      <div className="flex items-center gap-2">
        <CalendarClock className="size-5 text-russet" aria-hidden="true" />
        <h2 id="up-h" className="font-sans text-[16px] font-semibold">
          {translate("Next class")}
        </h2>
      </div>
      {l ? (
        <>
          <Link href={`/learn/lessons/${l.id}`} className="font-display text-xl font-semibold underline-offset-4 hover:underline">
            {l.title}
          </Link>
          <p className="text-muted-foreground">
            <span className="font-semibold text-foreground">{l.track === "arabic" ? translate("Arabic") : translate("Qur’an")}</span> · {formatSession(l.date, l.time)}
          </p>
          {l.session === "rescheduled" && l.rescheduledFrom ? (
            <p className="text-sm text-warning-fg">{translate("Moved from {{date}}", { date: formatSession(l.rescheduledFrom.date, l.rescheduledFrom.time) })}</p>
          ) : null}
          <JoinClassButton lesson={l} learnerId={learnerId} now={now} className="mt-auto pt-1" />
        </>
      ) : (
        <p className="text-muted-foreground">{translate("No more classes are scheduled.")}</p>
      )}
      <Link href="/learn/schedule" className="inline-flex min-h-11 items-center self-start text-[15px] font-medium text-primary underline underline-offset-4">
        {translate("Full schedule")}
      </Link>
    </section>
  );
}

export function GradesCard({ state, learnerId }: { state: AppState; learnerId: string }) {
  const { t: translate } = useTranslation();
  const st = standing(state, learnerId);
  const latest = [...marksFor(state, learnerId)].sort((a, b) => b.gradedAt.localeCompare(a.gradedAt))[0];
  return (
    <section aria-labelledby="grades-h" className="lift flex flex-col gap-3 card-surface p-5">
      <div className="flex items-center gap-2">
        <GraduationCap className="size-5 text-russet" aria-hidden="true" />
        <h2 id="grades-h" className="font-sans text-[16px] font-semibold">
          {translate("Your grades")}
        </h2>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-display text-[34px] font-semibold leading-none tabular-nums">{formatPct(st.overall)}</p>
          <p className="mt-1 text-[14px] text-muted-foreground">{translate("Overall")}{st.overall !== null ? ` · ${translate(gradeFor(st.overall).label)}` : ""}</p>
        </div>
        <GradeBadge pct={st.overall} showLabel={false} size="lg" />
      </div>
      {latest ? (
        <p className="rounded-[12px] bg-background/70 p-3 text-[14.5px]">
          <span className="text-muted-foreground">{translate("Latest:")}{" "}</span>
          <span className="font-semibold">{latest.title}</span> · {latest.score}/{latest.outOf}
          <span className="text-muted-foreground"> ({translate(TRACK_LABEL[latest.track])}, {Math.round(pct(latest))}%)</span>
        </p>
      ) : (
        <p className="text-muted-foreground">{translate("Marks appear here once your work is marked.")}</p>
      )}
      <Link href="/learn/grades" className="mt-auto inline-flex min-h-11 items-center self-start text-[15px] font-medium text-primary underline underline-offset-4">
        {translate("Reports and marks history")}
      </Link>
    </section>
  );
}

export function StoryCard({ state, cohort, progress, today }: { state: AppState; cohort: Cohort; progress: LearnerProgress; today: string }) {
  const { t: translate } = useTranslation();
  const story = storyToday(state, cohort.id, today);
  return (
    <section aria-labelledby="story-h" className="lift flex flex-col gap-3 card-surface p-5">
      <div className="flex items-center gap-2">
        <BookOpen className="size-5 text-russet" aria-hidden="true" />
        <h2 id="story-h" className="font-sans text-[16px] font-semibold">
          {translate("Today’s Qur’an story")}
        </h2>
      </div>
      {story ? (
        <>
          <p className="font-display text-xl font-semibold">{story.title}</p>
          <p className="flex flex-wrap gap-2 text-sm">
            {progress.storiesRead[story.id] ? (
              <Badge tone="positive">{translate("Read")}</Badge>
            ) : (
              <Badge tone="outline">{translate("Not read yet")}</Badge>
            )}
            {story.narration ? <Badge tone="neutral"><Headphones aria-hidden="true" />{" "}{translate("Can listen")}</Badge> : null}
          </p>
          <Link href="/learn/stories/today" className="inline-flex min-h-12 items-center gap-2 self-start rounded-[14px] border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background">
            {translate("Read today’s story")}{" "}<ArrowRight className="directional-icon size-4" aria-hidden="true" />
          </Link>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">{translate("There’s no new story today.")}</p>
          <Link href="/learn/stories" className="inline-flex min-h-12 items-center gap-2 self-start rounded-[14px] border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background">
            {translate("Browse past stories")}{" "}<ArrowRight className="directional-icon size-4" aria-hidden="true" />
          </Link>
        </>
      )}
    </section>
  );
}

export function FeedbackCards({ state, learnerId }: { state: AppState; learnerId: string }) {
  const { t: translate } = useTranslation();
  const ready = feedbackReady(state, learnerId);
  if (!ready.length) return null;
  return (
    <section aria-labelledby="fb-h" className="flex flex-col gap-3">
      <h2 id="fb-h" className="sr-only">
        {translate("Feedback ready")}
      </h2>
      {ready.map((a) => {
        const asg = state.assignments.find((x) => x.id === a.assignmentId);
        return (
          <Link
            key={a.id}
            href={`/learn/assignments/${a.assignmentId}#feedback`}
            className="lift pop-in flex min-h-16 items-center gap-4 rounded-[16px] border-[1.5px] border-[#b9cdb9] bg-accent p-4 text-primary hover:border-primary"
          >
            <MessageSquareText className="size-6 shrink-0" aria-hidden="true" />
            <span className="flex-1">
              <span className="block font-semibold">{translate("Feedback ready")}</span>
              <span className="block text-[15px] text-foreground">{translate("Your teacher has marked “{{title}}” and left a comment.", { title: asg?.title })}</span>
            </span>
            <ArrowRight className="directional-icon size-5" aria-hidden="true" />
          </Link>
        );
      })}
    </section>
  );
}

export function TrackCard({ state, track, cohort, progress, today }: { state: AppState; track: Track; cohort: Cohort; progress: LearnerProgress; today: string }) {
  const { t: translate } = useTranslation();
  const lessons = publishedLessons(state, cohort.id, track);
  const done = lessons.filter((l) => lessonLearnerState(l, progress, today) === "complete").length;
  const cur = currentLesson(state, cohort.id, track, progress, today);
  const label =
    track === "arabic"
      ? translate("{{count}} words practiced", { count: vocabCounts(progress).practised })
      : translate("{{done}} of {{total}} lessons complete", { done, total: lessons.length });
  const href = track === "arabic" ? "/learn/arabic" : "/learn/quran";
  return (
    <article className="lift group relative flex items-center gap-4 card-surface p-4 hover:border-foreground/50 sm:p-5">
      <TrackIconTile track={track} className="size-[72px]" />
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-[22px] font-semibold">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-xl">
            {track === "arabic" ? translate("Arabic") : translate("Qur’an")}
          </Link>
        </h3>
        <p className="text-[15px] text-muted-foreground">{label}</p>
        {cur ? (
          <p className="line-clamp-2 text-[15px]">
            {translate(lessonLearnerState(cur, progress, today) === "upcoming" ? "Next: {{value}}" : "Now: {{value}}", { value: cur.title })}
          </p>
        ) : (
          <p className="text-[15px] text-muted-foreground">{translate("First lesson coming soon")}</p>
        )}
      </div>
      <ArrowRight className="directional-icon size-6 text-primary transition-transform duration-[var(--dur-2)] group-hover:translate-x-1" aria-hidden="true" />
    </article>
  );
}

export function LessonStateBadge({ lesson, progress, today }: { lesson: Lesson; progress: LearnerProgress; today: string }) {
  const { t: translate } = useTranslation();
  const s = lessonLearnerState(lesson, progress, today);
  const map = {
    complete: { t: "Complete", tone: "positive" },
    available: { t: "Available", tone: "russet" },
    live: { t: "Live now", tone: "positive" },
    upcoming: { t: "Upcoming", tone: "outline" },
    cancelled: { t: "Cancelled", tone: "danger" },
    rescheduled: { t: "Rescheduled", tone: "warning" },
  } as const;
  const m = map[s];
  return <Badge tone={m.tone}>{translate(m.t)}</Badge>;
}

export function LessonList({ lessons, progress, today, from }: { lessons: Lesson[]; progress: LearnerProgress; today: string; from: string }) {
  const { t: translate } = useTranslation();
  return (
    <ol className="flex flex-col gap-2">
      {lessons.map((l) => (
        <li key={l.id}>
          <Link
            href={`/learn/lessons/${l.id}?from=${from}`}
            className={cn("lift flex min-h-16 flex-col gap-1 card-surface p-4 hover:border-foreground/50 sm:flex-row sm:items-center sm:justify-between")}
          >
            <span className="min-w-0">
              <span className="block text-sm text-muted-foreground">{translate("Week")}{" "}{l.week} · {formatSession(l.date, l.time)}</span>
              <span className="block font-semibold">{l.title}</span>
            </span>
            <LessonStateBadge lesson={l} progress={progress} today={today} />
          </Link>
        </li>
      ))}
    </ol>
  );
}
