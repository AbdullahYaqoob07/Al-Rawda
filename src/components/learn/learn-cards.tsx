"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, CalendarClock, CheckCircle2, ExternalLink, Headphones, MessageSquareText } from "lucide-react";
import { TrackIconTile } from "@/components/brand/track-icons";
import { Badge } from "@/components/ui/badge";
import { formatSession, formatYmd } from "@/lib/dates";
import {
  assignmentOpen,
  attemptsFor,
  currentLesson,
  feedbackReady,
  lessonLearnerState,
  nextClass,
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
  external?: boolean;
}

/** Spec 08: join live class > resume unfinished > next assigned task > current track or story. */
export function getPrimaryAction(state: AppState, learnerId: string, cohort: Cohort, progress: LearnerProgress, today: string): PrimaryAction {
  const lessons = publishedLessons(state, cohort.id);
  const live = lessons.find((l) => l.session === "open");
  if (live) {
    return { kind: "join", eyebrow: "Live now", title: live.title, detail: `${live.track === "arabic" ? "Arabic" : "Qur’an"} class is open to join.`, href: live.meetingUrl, cta: "Join class", external: true };
  }
  for (const l of lessons) {
    if (!l.practiceId) continue;
    const pp = progress.practice[l.practiceId];
    const practice = state.practices.find((p) => p.id === l.practiceId);
    if (pp && !pp.completed && practice && Object.keys(pp.answers).length > 0) {
      return {
        kind: "resume",
        eyebrow: "Continue Arabic",
        title: practice.title,
        detail: `Question ${pp.currentIndex + 1} of ${practice.questions.length}. You’ll start where you stopped.`,
        href: `/learn/practice/${practice.id}`,
        cta: "Continue practice",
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
        eyebrow: asg.track === "arabic" ? "Arabic assignment" : "Qur’an task",
        title: asg.title,
        detail: asg.dueDate ? `Due ${formatYmd(asg.dueDate)}.` : "Ready when you are.",
        href: `/learn/assignments/${asg.id}`,
        cta: "Open assignment",
      };
    }
  }
  for (const l of lessons) {
    if (!l.practiceId || l.date > today) continue;
    const pp = progress.practice[l.practiceId];
    const practice = state.practices.find((p) => p.id === l.practiceId);
    if (practice && !pp?.completed) {
      return { kind: "task", eyebrow: "Arabic practice", title: practice.title, detail: `${practice.questions.length} short questions.`, href: `/learn/practice/${practice.id}`, cta: "Start practice" };
    }
  }
  const story = storyToday(state, cohort.id, today);
  if (story && !progress.storiesRead[story.id]) {
    return { kind: "story", eyebrow: "Today’s Qur’an story", title: story.title, detail: "A short story to read, and one question to think about.", href: "/learn/stories/today", cta: "Read today’s story" };
  }
  const cur = currentLesson(state, cohort.id, "arabic", progress, today);
  return { kind: "track", eyebrow: "Arabic", title: cur?.title ?? "Arabic", detail: "Look back at this week’s lesson.", href: "/learn/arabic", cta: "Open Arabic" };
}

export function PrimaryActionCard({ action }: { action: PrimaryAction }) {
  return (
    <section aria-labelledby="primary-h" className="relative overflow-hidden rounded-[20px] bg-primary p-6 text-primary-foreground sm:p-8">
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
      {action.external ? (
        <a
          href={action.href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[17px] font-semibold text-primary hover:bg-[#f1f6f1] focus-visible:outline-white"
        >
          {action.cta} <ExternalLink className="size-5" aria-hidden="true" />
          <span className="sr-only">(opens the meeting in a new tab)</span>
        </a>
      ) : (
        <Link
          href={action.href}
          className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[17px] font-semibold text-primary hover:bg-[#f1f6f1] focus-visible:outline-white"
        >
          {action.cta} <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

export function UpcomingClassCard({ state, cohort, today }: { state: AppState; cohort: Cohort; today: string }) {
  const l = nextClass(state, cohort.id, today);
  return (
    <section aria-labelledby="up-h" className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <CalendarClock className="size-5 text-russet" aria-hidden="true" />
        <h2 id="up-h" className="font-sans text-[16px] font-semibold">
          Next class
        </h2>
      </div>
      {l ? (
        <>
          <Link href={`/learn/lessons/${l.id}`} className="font-display text-xl font-semibold underline-offset-4 hover:underline">
            {l.title}
          </Link>
          <p className="text-muted-foreground">
            <span className="font-semibold text-foreground">{l.track === "arabic" ? "Arabic" : "Qur’an"}</span> · {formatSession(l.date, l.time)}
          </p>
          {l.session === "open" ? (
            <Badge tone="positive" className="self-start">Join window open</Badge>
          ) : l.session === "rescheduled" && l.rescheduledFrom ? (
            <p className="text-sm">Moved from {formatSession(l.rescheduledFrom.date, l.rescheduledFrom.time)}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Join class opens 10 minutes before the start.</p>
          )}
        </>
      ) : (
        <p className="text-muted-foreground">No more classes scheduled.</p>
      )}
    </section>
  );
}

export function StoryCard({ state, cohort, progress, today }: { state: AppState; cohort: Cohort; progress: LearnerProgress; today: string }) {
  const story = storyToday(state, cohort.id, today);
  return (
    <section aria-labelledby="story-h" className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <BookOpen className="size-5 text-russet" aria-hidden="true" />
        <h2 id="story-h" className="font-sans text-[16px] font-semibold">
          Today’s Qur’an story
        </h2>
      </div>
      {story ? (
        <>
          <p className="font-display text-xl font-semibold">{story.title}</p>
          <p className="flex flex-wrap gap-2 text-sm">
            {progress.storiesRead[story.id] ? (
              <Badge tone="positive"><CheckCircle2 aria-hidden="true" /> Read</Badge>
            ) : (
              <Badge tone="outline">Not read yet</Badge>
            )}
            {story.narration ? <Badge tone="neutral"><Headphones aria-hidden="true" /> Can listen</Badge> : null}
          </p>
          <Link href="/learn/stories/today" className="inline-flex min-h-12 items-center gap-2 self-start rounded-[14px] border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background">
            Read today’s story <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">There’s no new story today.</p>
          <Link href="/learn/stories" className="inline-flex min-h-12 items-center gap-2 self-start rounded-[14px] border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background">
            Browse past stories <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </>
      )}
    </section>
  );
}

export function FeedbackCards({ state, learnerId }: { state: AppState; learnerId: string }) {
  const ready = feedbackReady(state, learnerId);
  if (!ready.length) return null;
  return (
    <section aria-labelledby="fb-h" className="flex flex-col gap-3">
      <h2 id="fb-h" className="sr-only">
        Feedback ready
      </h2>
      {ready.map((a) => {
        const asg = state.assignments.find((x) => x.id === a.assignmentId);
        return (
          <Link
            key={a.id}
            href={`/learn/assignments/${a.assignmentId}#feedback`}
            className="flex min-h-16 items-center gap-4 rounded-[16px] border-[1.5px] border-[#b9cdb9] bg-accent p-4 text-primary hover:border-primary"
          >
            <MessageSquareText className="size-6 shrink-0" aria-hidden="true" />
            <span className="flex-1">
              <span className="block font-semibold">Feedback ready</span>
              <span className="block text-[15px] text-foreground">Your teacher has one tip for “{asg?.title}”.</span>
            </span>
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        );
      })}
    </section>
  );
}

export function TrackCard({ state, track, cohort, progress, today }: { state: AppState; track: Track; cohort: Cohort; progress: LearnerProgress; today: string }) {
  const lessons = publishedLessons(state, cohort.id, track);
  const done = lessons.filter((l) => lessonLearnerState(l, progress, today) === "complete").length;
  const cur = currentLesson(state, cohort.id, track, progress, today);
  const label =
    track === "arabic"
      ? `${vocabCounts(progress).practised} words practised`
      : `${done} of ${lessons.length} lessons complete`;
  const href = track === "arabic" ? "/learn/arabic" : "/learn/quran";
  return (
    <article className="group relative flex items-center gap-4 rounded-[16px] border-[1.5px] border-border bg-card p-4 hover:border-foreground/50 sm:p-5">
      <TrackIconTile track={track} className="size-[72px]" />
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-[22px] font-semibold">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-[16px]">
            {track === "arabic" ? "Arabic" : "Qur’an"}
          </Link>
        </h3>
        <p className="text-[15px] text-muted-foreground">{label}</p>
        {cur ? (
          <p className="truncate text-[15px]">
            <span className="text-muted-foreground">{lessonLearnerState(cur, progress, today) === "upcoming" ? "Next: " : "Now: "}</span>
            {cur.title}
          </p>
        ) : (
          <p className="text-[15px] text-muted-foreground">First lesson coming soon</p>
        )}
      </div>
      <ArrowRight className="size-6 text-primary" aria-hidden="true" />
    </article>
  );
}

export function LessonStateBadge({ lesson, progress, today }: { lesson: Lesson; progress: LearnerProgress; today: string }) {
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
  return <Badge tone={m.tone}>{s === "complete" ? <CheckCircle2 aria-hidden="true" /> : null}{m.t}</Badge>;
}

export function LessonList({ lessons, progress, today, from }: { lessons: Lesson[]; progress: LearnerProgress; today: string; from: string }) {
  return (
    <ol className="flex flex-col gap-2">
      {lessons.map((l) => (
        <li key={l.id}>
          <Link
            href={`/learn/lessons/${l.id}?from=${from}`}
            className={cn("flex min-h-16 flex-col gap-1 rounded-[14px] border border-border bg-card p-4 hover:border-foreground/50 sm:flex-row sm:items-center sm:justify-between")}
          >
            <span className="min-w-0">
              <span className="block text-sm text-muted-foreground">Week {l.week} · {formatSession(l.date, l.time)}</span>
              <span className="block font-semibold">{l.title}</span>
            </span>
            <LessonStateBadge lesson={l} progress={progress} today={today} />
          </Link>
        </li>
      ))}
    </ol>
  );
}
