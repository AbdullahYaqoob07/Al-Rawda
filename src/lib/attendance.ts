import { cohortInstant } from "./schedule";
import { publishedLessons } from "./selectors";
import type { AppState, AttendanceRecord, AttendanceStatus, ClassJoin, Learner, Lesson } from "./types";

/** Joining more than this many minutes after the start counts as late. */
export const LATE_AFTER_MIN = 5;

export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = {
  present: "Present",
  late: "Late",
  absent: "Absent",
  excused: "Excused",
};

/** Single-letter codes for the register grid. Always shown with a key, never on their own. */
export const ATTENDANCE_CODE: Record<AttendanceStatus, string> = {
  present: "P",
  late: "L",
  absent: "A",
  excused: "E",
};

export const ATTENDANCE_ORDER: AttendanceStatus[] = ["present", "late", "absent", "excused"];

/** Learners with a confirmed place in the cohort: the people on the register. */
export function registerRoster(s: AppState, cohortId: string): Learner[] {
  const ids = s.enrollments.filter((e) => e.cohortId === cohortId && e.status === "confirmed").map((e) => e.learnerId);
  return s.learners.filter((l) => ids.includes(l.id)).sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/** Classes that have started (or been marked complete) and were not cancelled, oldest first. */
export function heldClasses(s: AppState, cohortId: string, now: Date = new Date()): Lesson[] {
  return publishedLessons(s, cohortId)
    .filter((l) => l.session !== "cancelled" && (l.session === "completed" || l.session === "open" || cohortInstant(l.date, l.time) <= now))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

export interface AttendanceEntry {
  status: AttendanceStatus | null;
  /** register = taken by the teacher; meet = inferred from the Join class button, not yet confirmed. */
  source: "register" | "meet" | null;
  minutesLate?: number;
  record?: AttendanceRecord;
  join?: ClassJoin;
}

/** What we know about one learner at one class: the register if taken, otherwise their Join class time. */
export function attendanceEntry(s: AppState, lesson: Lesson, learnerId: string): AttendanceEntry {
  const record = s.attendance.find((a) => a.lessonId === lesson.id && a.learnerId === learnerId);
  const join = s.joins.find((j) => j.lessonId === lesson.id && j.learnerId === learnerId);
  if (record) return { status: record.status, source: "register", minutesLate: record.minutesLate, record, join };
  if (join) {
    const late = Math.round((Date.parse(join.at) - cohortInstant(lesson.date, lesson.time).getTime()) / 60_000);
    return late > LATE_AFTER_MIN
      ? { status: "late", source: "meet", minutesLate: late, join }
      : { status: "present", source: "meet", join };
  }
  return { status: null, source: null };
}

export interface AttendanceSummary {
  held: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  unrecorded: number;
  /** present + late */
  attended: number;
  /** Classes that count toward the rate: held, minus excused and not yet recorded. */
  counted: number;
  rate: number | null;
}

export function attendanceSummary(s: AppState, learnerId: string, cohortId: string, now: Date = new Date(), uptoWeek?: number): AttendanceSummary {
  const held = heldClasses(s, cohortId, now).filter((l) => uptoWeek === undefined || l.week <= uptoWeek);
  const out = { held: held.length, present: 0, late: 0, absent: 0, excused: 0, unrecorded: 0 };
  for (const l of held) {
    const e = attendanceEntry(s, l, learnerId);
    if (e.status) out[e.status] += 1;
    else out.unrecorded += 1;
  }
  const attended = out.present + out.late;
  const counted = out.present + out.late + out.absent;
  return { ...out, attended, counted, rate: counted ? (attended / counted) * 100 : null };
}

/** Whether the teacher has saved a register for this class. */
export function registerTaken(s: AppState, lessonId: string) {
  return s.attendance.some((a) => a.lessonId === lessonId);
}
