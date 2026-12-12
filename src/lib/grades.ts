import type { AppState, AssessmentKind, Lesson, Mark, ReportCard, Track } from "./types";
import { publishedLessons } from "./selectors";
import { attendanceEntry } from "./attendance";

/* ---------------- Scale ---------------- */

export interface GradeBand {
  min: number;
  letter: string;
  label: string;
  arabic: string;
  tone: "excellent" | "good" | "fair" | "support";
}

/** Grade scale shown on every report (percentage → letter and descriptor). */
export const GRADE_SCALE: GradeBand[] = [
  { min: 90, letter: "A", label: "Excellent", arabic: "ممتاز", tone: "excellent" },
  { min: 80, letter: "B", label: "Very good", arabic: "جيد جدًا", tone: "good" },
  { min: 70, letter: "C", label: "Good", arabic: "جيد", tone: "good" },
  { min: 60, letter: "D", label: "Satisfactory", arabic: "مقبول", tone: "fair" },
  { min: 0, letter: "E", label: "Needs support", arabic: "يحتاج إلى دعم", tone: "support" },
];

export function gradeFor(pct: number): GradeBand {
  return GRADE_SCALE.find((g) => pct >= g.min) ?? GRADE_SCALE[GRADE_SCALE.length - 1];
}

/* ---------------- Weights ---------------- */

export const KIND_LABEL: Record<AssessmentKind, string> = {
  homework: "Homework",
  quiz: "Quiz",
  recitation: "Recitation",
  participation: "Class participation",
};

/** How each subject grade is built. Categories without marks yet are left out and the rest re-weighted. */
export const CATEGORY_WEIGHTS: Record<Track, Partial<Record<AssessmentKind, number>>> = {
  arabic: { homework: 0.4, quiz: 0.4, participation: 0.2 },
  quran: { recitation: 0.6, homework: 0.2, participation: 0.2 },
};

export const TRACK_LABEL: Record<Track, string> = { arabic: "Arabic", quran: "Qur’an" };

export const pct = (m: Pick<Mark, "score" | "outOf">) => (m.outOf > 0 ? (m.score / m.outOf) * 100 : 0);
export const round = (n: number) => Math.round(n);

/* ---------------- Queries ---------------- */

export function marksFor(s: AppState, learnerId: string, opts: { track?: Track; uptoWeek?: number; week?: number } = {}): Mark[] {
  return s.marks
    .filter(
      (m) =>
        m.learnerId === learnerId &&
        (!opts.track || m.track === opts.track) &&
        (opts.uptoWeek === undefined || m.week <= opts.uptoWeek) &&
        (opts.week === undefined || m.week === opts.week),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.gradedAt.localeCompare(b.gradedAt));
}

export interface CategoryScore {
  kind: AssessmentKind;
  weight: number;
  pct: number | null;
  count: number;
}

export interface SubjectScore {
  track: Track;
  pct: number | null;
  categories: CategoryScore[];
}

/** Weighted subject percentage from the given marks (all must be for `track`). */
export function subjectScore(track: Track, marks: Mark[]): SubjectScore {
  const weights = CATEGORY_WEIGHTS[track];
  const categories: CategoryScore[] = (Object.keys(weights) as AssessmentKind[]).map((kind) => {
    const ms = marks.filter((m) => m.kind === kind);
    const score = ms.reduce((a, m) => a + m.score, 0);
    const outOf = ms.reduce((a, m) => a + m.outOf, 0);
    return { kind, weight: weights[kind]!, pct: outOf > 0 ? (score / outOf) * 100 : null, count: ms.length };
  });
  const present = categories.filter((c) => c.pct !== null);
  const totalW = present.reduce((a, c) => a + c.weight, 0);
  const value = totalW > 0 ? present.reduce((a, c) => a + (c.pct as number) * c.weight, 0) / totalW : null;
  return { track, pct: value, categories };
}

export interface Standing {
  arabic: SubjectScore;
  quran: SubjectScore;
  overall: number | null;
  markCount: number;
}

/** Subject and overall standing, optionally limited to marks up to a week (for reports). */
export function standing(s: AppState, learnerId: string, uptoWeek?: number): Standing {
  const arabic = subjectScore("arabic", marksFor(s, learnerId, { track: "arabic", uptoWeek }));
  const quran = subjectScore("quran", marksFor(s, learnerId, { track: "quran", uptoWeek }));
  const parts = [arabic.pct, quran.pct].filter((p): p is number => p !== null);
  return {
    arabic,
    quran,
    overall: parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null,
    markCount: marksFor(s, learnerId, { uptoWeek }).length,
  };
}

/** Classes held so far (by week) and how many the learner attended (has a participation mark). */
/**
 * Attendance up to (not including) today, from the class register, or from Join class when the
 * register has not been taken. Excused absences are left out of the total.
 */
export function attendance(s: AppState, learnerId: string, cohortId: string, today: string, uptoWeek?: number) {
  const held = publishedLessons(s, cohortId).filter(
    (l: Lesson) =>
      l.session !== "cancelled" && (l.date < today || l.session === "completed") && (uptoWeek === undefined || l.week <= uptoWeek),
  );
  let attended = 0, late = 0, absent = 0, excused = 0;
  for (const l of held) {
    const st = attendanceEntry(s, l, learnerId).status;
    if (st === "present" || st === "late") attended += 1;
    if (st === "late") late += 1;
    if (st === "absent") absent += 1;
    if (st === "excused") excused += 1;
  }
  return { attended, total: attended + absent, late, absent, excused };
}

/** Running subject percentage after each week, for the marks-history chart. */
export function weeklyTrend(s: AppState, learnerId: string, weeks: number) {
  return Array.from({ length: weeks }, (_, i) => {
    const w = i + 1;
    const hasMarks = s.marks.some((m) => m.learnerId === learnerId && m.week === w);
    if (!hasMarks) return { week: w, arabic: null, quran: null, overall: null };
    const st = standing(s, learnerId, w);
    return { week: w, arabic: st.arabic.pct, quran: st.quran.pct, overall: st.overall };
  });
}

export function reportsFor(s: AppState, learnerId: string): ReportCard[] {
  return s.reports.filter((r) => r.learnerId === learnerId).sort((a, b) => b.week - a.week);
}

/** The pilot week a date falls in (1-based), clamped to the cohort length. */
export function weekOf(startDate: string, ymd: string, weeks: number) {
  const diff = Math.floor((Date.parse(ymd) - Date.parse(startDate)) / 86_400_000);
  return Math.min(weeks, Math.max(1, Math.floor(diff / 7) + 1));
}

/** Practice quiz mark: 2 points first time without a hint, 1 point when correct later or with a hint. */
export function quizPoints(answers: Record<string, { status: string; independent?: boolean }>, questionIds: string[]) {
  const score = questionIds.reduce((a, id) => {
    const ans = answers[id];
    if (!ans || ans.status !== "correct") return a;
    return a + (ans.independent ? 2 : 1);
  }, 0);
  return { score, outOf: questionIds.length * 2 };
}
