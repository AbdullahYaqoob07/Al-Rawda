import { TRACK_LABEL } from "./grades";
import { governingEnrollment } from "./selectors";
import type { AppState, Lesson, Resource } from "./types";

/** A class target is live once its lesson is published and not cancelled. */
export function classIsLive(l: Lesson) {
  return l.status === "published" && l.session !== "cancelled";
}

type Translate = (key: string, values?: Record<string, unknown>) => string;

export function lessonLabel(l: Lesson, translate: Translate) {
  return translate("Week {{week}} {{track}} · {{title}}", { week: l.week, track: translate(TRACK_LABEL[l.track]), title: l.title });
}

export function cohortShortName(s: AppState, cohortId: string) {
  return s.cohorts.find((c) => c.id === cohortId)?.name.split("·")[0].trim() ?? "Cohort";
}

/** Why a learner in this cohort can see the material: the whole cohort, or specific classes. */
export function reachFor(s: AppState, r: Pick<Resource,"cohortIds"|"lessonIds">, cohortId: string): { wholeCohort: boolean; classes: Lesson[] } | null {
  const wholeCohort = r.cohortIds.includes(cohortId);
  const classes = r.lessonIds
    .map((id) => s.lessons.find((l) => l.id === id))
    .filter((l): l is Lesson => !!l && l.cohortId === cohortId && classIsLive(l));
  return wholeCohort || classes.length ? { wholeCohort, classes } : null;
}

/** Materials a confirmed student can open, newest first. Membership is checked on every read. */
export function visibleResources(s: AppState, learnerId: string) {
  const e = governingEnrollment(s, learnerId);
  if (!e || e.status !== "confirmed" || !e.cohortId) return [];
  const cohortId = e.cohortId;
  return s.resources
    .map((r) => ({ resource: r, reach: reachFor(s, r, cohortId) }))
    .filter((x): x is { resource: Resource; reach: NonNullable<ReturnType<typeof reachFor>> } => !!x.reach)
    .sort((a, b) => b.resource.updatedAt.localeCompare(a.resource.updatedAt));
}

/** Materials shared with one specific class (shown in that lesson’s Materials section). */
export function resourcesForLesson(s: AppState, lesson: Lesson) {
  if (!classIsLive(lesson)) return [];
  return s.resources.filter((r) => r.lessonIds.includes(lesson.id));
}

/** Audience lines for the teacher’s list, e.g. “Pilot group A, whole cohort”. */
export function audienceLines(s: AppState, r: Resource, translate: Translate) {
  const lines = r.cohortIds.map((c) => translate("{{group}}, whole cohort", { group: cohortShortName(s, c) }));
  for (const id of r.lessonIds) {
    const l = s.lessons.find((x) => x.id === id);
    if (!l) continue;
    const note = l.session === "cancelled" ? ` ${translate("(class cancelled)")}` : l.status !== "published" ? ` ${translate("(visible when published)")}` : "";
    lines.push(`${cohortShortName(s, l.cohortId)}: ${lessonLabel(l, translate)}${note}`);
  }
  return lines;
}

/** How many confirmed students can currently open the material. */
export function studentReach(s: AppState, r: Resource) {
  return s.enrollments.filter((e) => e.status === "confirmed" && e.cohortId && reachFor(s, r, e.cohortId)).length;
}
