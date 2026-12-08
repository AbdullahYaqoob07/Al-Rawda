import type { AppState, Attempt, Enrollment, Lesson, LearnerProgress, Story, Track } from "./types";

export const EMPTY_PROGRESS: LearnerProgress = { vocab: {}, lessonsComplete: [], storiesRead: {}, practice: {} };

export function progressOf(s: AppState, learnerId: string): LearnerProgress {
  return s.progress[learnerId] ?? EMPTY_PROGRESS;
}

export function enrollmentsForLearner(s: AppState, learnerId: string): Enrollment[] {
  return s.enrollments.filter((e) => e.learnerId === learnerId && e.status !== "cancelled");
}

/** The enrollment that governs classroom access (confirmed wins, then newest). */
export function governingEnrollment(s: AppState, learnerId: string): Enrollment | undefined {
  const list = enrollmentsForLearner(s, learnerId);
  return list.find((e) => e.status === "confirmed") ?? list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

export function isLearnerActive(s: AppState, learnerId: string) {
  return governingEnrollment(s, learnerId)?.status === "confirmed";
}

export function learnerCohort(s: AppState, learnerId: string) {
  const e = governingEnrollment(s, learnerId);
  return e?.cohortId ? s.cohorts.find((c) => c.id === e.cohortId) : undefined;
}

export function publishedLessons(s: AppState, cohortId: string, track?: Track): Lesson[] {
  return s.lessons
    .filter((l) => l.cohortId === cohortId && l.status === "published" && (!track || l.track === track))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

export type LessonLearnerState = "complete" | "available" | "live" | "upcoming" | "cancelled" | "rescheduled";

export function lessonLearnerState(l: Lesson, progress: LearnerProgress, today: string): LessonLearnerState {
  if (l.session === "cancelled") return "cancelled";
  if (progress.lessonsComplete.includes(l.id)) return "complete";
  if (l.session === "open") return "live";
  if (l.session === "rescheduled" && l.date >= today) return "rescheduled";
  if (l.date <= today || l.session === "completed") return "available";
  return "upcoming";
}

export function currentLesson(s: AppState, cohortId: string, track: Track, progress: LearnerProgress, today: string) {
  const list = publishedLessons(s, cohortId, track);
  const live = list.find((l) => l.session === "open");
  if (live) return live;
  // most recent available lesson with unfinished work, else next upcoming
  const available = list.filter((l) => lessonLearnerState(l, progress, today) === "available");
  const latest = available[available.length - 1];
  if (latest) return latest;
  return list.find((l) => l.date >= today && l.session !== "cancelled") ?? list[list.length - 1];
}

export function nextClass(s: AppState, cohortId: string, today: string): Lesson | undefined {
  return publishedLessons(s, cohortId).find(
    (l) => l.session === "open" || (l.date >= today && (l.session === "scheduled" || l.session === "rescheduled")),
  );
}

export function assignmentOpen(s: AppState, assignmentId: string, cohortId: string, today: string) {
  const a = s.assignments.find((x) => x.id === assignmentId);
  const l = a ? s.lessons.find((x) => x.id === a.lessonId) : undefined;
  if (!a || !l || l.cohortId !== cohortId || l.status !== "published") return false;
  return (a.availableFrom ?? l.date) <= today;
}

export function attemptsFor(s: AppState, learnerId: string, assignmentId: string): Attempt[] {
  return s.attempts.filter((a) => a.learnerId === learnerId && a.assignmentId === assignmentId).sort((a, b) => a.number - b.number);
}

export function vocabCounts(p: LearnerProgress) {
  const v = Object.values(p.vocab);
  return {
    practised: v.length,
    independent: v.filter((x) => x.independent).length,
    hintAssisted: v.filter((x) => x.hintAssisted && !x.independent).length,
  };
}

export function quranReviews(s: AppState, learnerId: string) {
  const quranAssignmentIds = new Set(s.assignments.filter((a) => a.track === "quran").map((a) => a.id));
  const reviewed = s.attempts.filter((a) => a.learnerId === learnerId && quranAssignmentIds.has(a.assignmentId) && a.status === "reviewed");
  const checks = s.readingChecks.filter((r) => r.learnerId === learnerId);
  const latestAttempt = reviewed.sort((a, b) => (b.feedback?.reviewedAt ?? "").localeCompare(a.feedback?.reviewedAt ?? ""))[0];
  return {
    count: reviewed.length + checks.length,
    latestNextStep: latestAttempt?.feedback?.nextStep ?? checks[checks.length - 1]?.nextStep,
  };
}

export function feedbackReady(s: AppState, learnerId: string) {
  return s.attempts.filter((a) => a.learnerId === learnerId && a.status === "reviewed" && !a.feedbackSeen);
}

/* ---------------- Stories ---------------- */

export function isStoryLive(story: Story, today: string) {
  return story.status === "scheduled" && !!story.date && story.date <= today;
}

export function storyToday(s: AppState, cohortId: string, today: string) {
  return s.stories.find((st) => st.cohortId === cohortId && st.status === "scheduled" && st.date === today);
}

export function releasedStories(s: AppState, cohortId: string, today: string) {
  return s.stories
    .filter((st) => st.cohortId === cohortId && isStoryLive(st, today))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export function storySlotConflict(s: AppState, story: { id: string; cohortId: string; date?: string }) {
  if (!story.date) return undefined;
  return s.stories.find(
    (o) => o.id !== story.id && o.cohortId === story.cohortId && o.date === story.date && (o.status === "scheduled" || o.status === "reviewed"),
  );
}
