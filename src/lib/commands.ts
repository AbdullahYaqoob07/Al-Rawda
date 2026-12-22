import { ApiError } from "./api-error";
import { addDays, cohortToday, isValidYmd } from "./dates";
import { quizPoints } from "./grades";
import { canChat } from "./messages";
import { storySlotConflict } from "./selectors";
import { PILOT } from "@/content/pilot";
import type {
  AgeBand,
  AnswerState,
  AppState,
  AssessmentKind,
  Asset,
  Assignment,
  Attempt,
  AttendanceStatus,
  ChatMessage,
  ChatMessageKind,
  LearnerProgress,
  Lesson,
  Mark,
  PracticeQuestion,
  ReportCard,
  SessionState,
  Story,
  Track,
} from "./types";

/**
 * Every change to app state, as plain functions on a draft. The demo runs them in the browser;
 * the server runs the same functions on rows from D1 after checking who is asking.
 */
const nowIso = () => new Date().toISOString();
export const rid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

function ensureProgress(d: AppState, learnerId: string): LearnerProgress {
  if (!d.progress[learnerId]) d.progress[learnerId] = { vocab: {}, lessonsComplete: [], storiesRead: {}, practice: {} };
  return d.progress[learnerId];
}

function blankAnswer(): AnswerState {
  return { status: "unanswered", tries: 0, hintShown: false, hintUsed: false, replays: 0 };
}

function ensurePractice(d: AppState, learnerId: string, practiceId: string) {
  const p = ensureProgress(d, learnerId);
  if (!p.practice[practiceId]) {
    p.practice[practiceId] = { currentIndex: 0, answers: {}, completed: false, startedAt: nowIso(), updatedAt: nowIso() };
  }
  return p.practice[practiceId];
}

/** Auto-marks a finished practice quiz. Practicing again keeps the better result. */
function recordQuizMark(d: AppState, learnerId: string, practiceId: string) {
  const practice = d.practices.find((p) => p.id === practiceId);
  const pp = d.progress[learnerId]?.practice[practiceId];
  if (!practice || !pp) return;
  const lesson = d.lessons.find((l) => l.id === practice.lessonId);
  const { score, outOf } = quizPoints(pp.answers, practice.questions.map((q) => q.id));
  const existing = d.marks.find((m) => m.learnerId === learnerId && m.source?.practiceId === practiceId);
  if (existing && existing.score / existing.outOf >= score / outOf) return;
  const next: Mark = {
    id: existing?.id ?? rid("mk"),
    learnerId,
    track: lesson?.track ?? "arabic",
    kind: "quiz",
    title: `Practice quiz: ${practice.title}`,
    week: lesson?.week ?? 1,
    date: cohortToday(),
    score,
    outOf,
    source: { practiceId, lessonId: lesson?.id },
    gradedBy: "Marked automatically",
    gradedAt: nowIso(),
  };
  d.marks = existing ? d.marks.map((m) => (m.id === existing.id ? next : m)) : [...d.marks, next];
}

/** Accepts "meet.google.com/abc-defg-hij" with or without https:// and returns the canonical link, or null. */
export function normalizeMeetLink(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if (url.hostname !== "meet.google.com" || url.pathname.length < 2) return null;
    return `https://meet.google.com${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

export interface LearnerStepInput {
  learnerId?: string;
  displayName: string;
  ageBand: AgeBand;
  accessNote?: string;
}

export interface MarkInput {
  id?: string;
  learnerId: string;
  track: Track;
  kind: AssessmentKind;
  title: string;
  week: number;
  date: string;
  score: number;
  outOf: number;
  comment?: string;
  lessonId?: string;
}

export interface RegisterLine {
  learnerId: string;
  status: AttendanceStatus;
  minutesLate?: number;
  note?: string;
}

export function saveEnrollmentLearner(d: AppState, familyId: string, input: LearnerStepInput, enrollmentId?: string) {
  let learnerId = input.learnerId;
  if (learnerId) {
    const l = d.learners.find((x) => x.id === learnerId && x.familyId === familyId);
    if (!l) throw new ApiError("invalid", "Choose a learner from your family.", "learnerId");
    l.displayName = input.displayName.trim();
    l.ageBand = input.ageBand;
  } else {
    learnerId = rid("lr");
    d.learners.push({ id: learnerId, familyId, displayName: input.displayName.trim(), ageBand: input.ageBand });
  }
  const existingActive = d.enrollments.find(
    (e) => e.learnerId === learnerId && e.id !== enrollmentId && ["pending", "confirmed", "needs_action"].includes(e.status),
  );
  if (existingActive) {
    throw new ApiError("conflict", `${input.displayName.trim()} already has an enrollment (${existingActive.reference}).`, "learnerId");
  }
  let enr = d.enrollments.find((e) =>
    enrollmentId ? e.id === enrollmentId && e.familyId === familyId : e.learnerId === learnerId && e.status === "draft",
  );
  if (!enr) {
    const n = Math.max(1060, ...d.enrollments.map((e) => Number(e.reference.slice(3)) || 0)) + 1;
    enr = {
      id: rid("enr"),
      reference: `AR-${n}`,
      familyId,
      learnerId,
      cohortId: null,
      status: "draft",
      draftStep: 2,
      amountCents: PILOT.feeCents,
      currency: PILOT.currency,
      accessNote: "",
      createdAt: nowIso(),
      history: [{ at: nowIso(), label: "Draft started" }],
    };
    d.enrollments.push(enr);
  }
  enr.learnerId = learnerId;
  enr.accessNote = (input.accessNote ?? "").trim();
  enr.draftStep = Math.max(enr.draftStep, 2) as 2 | 3;
  return enr.id;
}

export function saveEnrollmentCohort(d: AppState, enrollmentId: string, cohortId: string) {
  const enr = d.enrollments.find((e) => e.id === enrollmentId);
  const cohort = d.cohorts.find((c) => c.id === cohortId);
  if (!enr) throw new ApiError("invalid", "We couldn’t find this enrollment.");
  if (enr.status !== "draft") throw new ApiError("conflict", "This enrollment was already sent.");
  if (!cohort || cohort.status !== "open" || cohort.seatsTaken >= cohort.capacity) {
    throw new ApiError("conflict", "This cohort filled up. Choose another time.", "cohortId");
  }
  enr.cohortId = cohortId;
  enr.amountCents = cohort.feeCents;
  enr.currency = cohort.currency;
  enr.draftStep = 3;
}

export function submitEnrollment(d: AppState, enrollmentId: string) {
  const enr = d.enrollments.find((e) => e.id === enrollmentId);
  if (!enr) throw new ApiError("invalid", "We couldn’t find this enrollment.");
  if (enr.status !== "draft") return enr.id; // repeated submission opens the same enrollment
  const cohort = d.cohorts.find((c) => c.id === enr.cohortId);
  if (!cohort || cohort.status !== "open" || cohort.seatsTaken >= cohort.capacity) {
    enr.draftStep = 2;
    throw new ApiError("conflict", "This cohort filled up. Choose another time.", "cohortId");
  }
  cohort.seatsTaken += 1;
  if (cohort.seatsTaken >= cohort.capacity) cohort.status = "full";
  enr.status = "pending";
  enr.submittedAt = nowIso();
  enr.paymentDeadline = addDays(cohortToday(), 3);
  enr.history.push({ at: nowIso(), label: "Enrollment submitted" });
  return enr.id;
}

export function discardEnrollmentDraft(d: AppState, enrollmentId: string) {
  const draft = d.enrollments.find((e) => e.id === enrollmentId && e.status === "draft");
  if (!draft) return;
  d.enrollments = d.enrollments.filter((e) => e !== draft);
  // A learner who was only ever added by this draft goes with it.
  if (!d.enrollments.some((e) => e.learnerId === draft.learnerId)) d.learners = d.learners.filter((l) => l.id !== draft.learnerId);
}

export function updateLearnerProfile(d: AppState, learnerId: string, displayName: string, ageBand: AgeBand) {
  const l = d.learners.find((x) => x.id === learnerId);
  if (!l) throw new ApiError("invalid", "Learner not found.");
  l.displayName = displayName.trim();
  l.ageBand = ageBand;
}

export function updateAdultName(d: AppState, familyId: string, name: string) {
  const f = d.families.find((x) => x.id === familyId);
  if (f) f.adultName = name.trim();
}

export function confirmEnrollment(d: AppState, enrollmentId: string) {
  const enr = d.enrollments.find((e) => e.id === enrollmentId);
  if (!enr) throw new ApiError("invalid", "Enrollment not found.");
  if (enr.status === "confirmed") return enr; // repeated confirmation stays consistent
  if (enr.status !== "pending" && enr.status !== "needs_action") {
    throw new ApiError("conflict", "Only pending enrollments can be confirmed.");
  }
  enr.status = "confirmed";
  enr.issue = undefined;
  enr.confirmedAt = nowIso();
  enr.history.push({ at: nowIso(), label: "Payment confirmed by the instructor" });
  return enr;
}

export function requestCorrection(d: AppState, enrollmentId: string, reason: string) {
  const enr = d.enrollments.find((e) => e.id === enrollmentId);
  if (!enr) throw new ApiError("invalid", "Enrollment not found.");
  if (enr.status !== "pending") throw new ApiError("conflict", "Only pending enrollments can be sent back for correction.");
  enr.status = "needs_action";
  enr.issue = reason.trim();
  enr.history.push({ at: nowIso(), label: "Instructor requested a correction" });
}

export function setLessonSession(d: AppState, lessonId: string, session: SessionState, newSlot?: { date: string; time: string }) {
  const l = d.lessons.find((x) => x.id === lessonId);
  if (!l) throw new ApiError("invalid", "Lesson not found.");
  if (session === "rescheduled") {
    if (!newSlot || !isValidYmd(newSlot.date)) throw new ApiError("invalid", "Enter the new date as YYYY-MM-DD.", "date");
    const moved = l.date !== newSlot.date || l.time !== newSlot.time;
    if (!moved && l.session !== "rescheduled") throw new ApiError("invalid", "Choose a new date or time for this class.", "date");
    // Saving other changes to a class that already moved keeps its original "moved from" slot.
    if (moved) l.rescheduledFrom = { date: l.date, time: l.time };
    l.date = newSlot.date;
    l.time = newSlot.time;
  }
  l.session = session;
  l.updatedAt = nowIso();
}

export function saveLesson(d: AppState, lesson: Lesson, opts: { expectedUpdatedAt?: string } = {}) {
  const idx = d.lessons.findIndex((x) => x.id === lesson.id);
  if (idx >= 0 && opts.expectedUpdatedAt && d.lessons[idx].updatedAt !== opts.expectedUpdatedAt) {
    throw new ApiError("conflict", "This lesson changed elsewhere. Reload it or copy your changes.");
  }
  const current = d.lessons[idx];
  // Practice and assignment links are saved on their own, so an older copy of the lesson can't drop them.
  const next = { ...lesson, practiceId: current?.practiceId ?? lesson.practiceId, assignmentId: current?.assignmentId ?? lesson.assignmentId, updatedAt: nowIso() };
  if (idx >= 0) d.lessons[idx] = next;
  else d.lessons.push(next);
  return next;
}

export function setLessonPublished(d: AppState, lessonId: string, published: boolean) {
  const l = d.lessons.find((x) => x.id === lessonId);
  if (!l) throw new ApiError("invalid", "Lesson not found.");
  l.status = published ? "published" : "draft";
  l.publishedAt = published ? nowIso() : undefined;
  l.updatedAt = nowIso();
  return l;
}

export function savePracticeQuestions(d: AppState, practiceId: string, lessonId: string, title: string, questions: PracticeQuestion[]) {
  const p = d.practices.find((x) => x.id === practiceId);
  if (p) {
    p.title = title;
    p.questions = questions;
  } else {
    d.practices.push({ id: practiceId, lessonId, title, questions });
    const l = d.lessons.find((x) => x.id === lessonId);
    if (l) l.practiceId = practiceId;
  }
}

export function saveStory(d: AppState, story: Story) {
  if (story.date && (story.status === "scheduled" || story.status === "reviewed")) {
    const clash = storySlotConflict(d, story);
    if (clash) throw new ApiError("conflict", clash.id, "date");
  }
  const next = { ...story, updatedAt: nowIso() };
  const idx = d.stories.findIndex((x) => x.id === story.id);
  if (idx >= 0) d.stories[idx] = next;
  else d.stories.push(next);
  return next;
}

/** Marks the attempt and records the homework mark. A later attempt's mark replaces the earlier one for the same assignment. */
export function sendFeedback(d: AppState, attemptId: string, nextStep: string, revisionAllowed: boolean, reviewer: string, result: { score: number; outOf: number }) {
  const a = d.attempts.find((x) => x.id === attemptId);
  if (!a) throw new ApiError("invalid", "Attempt not found.");
  if (a.status === "reviewed") throw new ApiError("conflict", `This attempt was already reviewed by ${a.feedback?.reviewer ?? "another teacher"}.`);
  if (!(result.score >= 0 && result.score <= result.outOf)) throw new ApiError("invalid", `Enter a mark between 0 and ${result.outOf}.`, "score");
  a.status = "reviewed";
  a.feedback = { nextStep: nextStep.trim(), revisionAllowed, reviewedAt: nowIso(), reviewer };
  a.feedbackSeen = false;
  const asg = d.assignments.find((x) => x.id === a.assignmentId);
  const lesson = asg ? d.lessons.find((l) => l.id === asg.lessonId) : undefined;
  if (asg) {
    const sameAssignment = (m: Mark) => m.learnerId === a.learnerId && m.kind === "homework" && d.attempts.some((t) => t.id === m.source?.attemptId && t.assignmentId === asg.id);
    d.marks = d.marks.filter((m) => !sameAssignment(m));
    d.marks.push({
      id: rid("mk"),
      learnerId: a.learnerId,
      track: asg.track,
      kind: "homework",
      title: a.number > 1 ? `${asg.title} (attempt ${a.number})` : asg.title,
      week: lesson?.week ?? 1,
      date: cohortToday(),
      score: result.score,
      outOf: result.outOf,
      comment: nextStep.trim(),
      source: { attemptId: a.id, lessonId: lesson?.id },
      gradedBy: reviewer,
      gradedAt: nowIso(),
    });
  }
  return a;
}

/** Teacher-entered mark (recitation, participation, oral checks). Saving again with the same id edits it. */
export function saveMark(d: AppState, input: MarkInput, gradedBy: string) {
  if (!(input.outOf > 0)) throw new ApiError("invalid", "Enter what the mark is out of.", "outOf");
  if (!(input.score >= 0 && input.score <= input.outOf)) throw new ApiError("invalid", `Enter a mark between 0 and ${input.outOf}.`, "score");
  const existing = input.id ? d.marks.find((m) => m.id === input.id) : undefined;
  // One participation mark per learner per class.
  if (input.kind === "participation" && input.lessonId) {
    const dup = d.marks.find((m) => m.id !== input.id && m.learnerId === input.learnerId && m.kind === "participation" && m.source?.lessonId === input.lessonId);
    if (dup) throw new ApiError("conflict", "This class already has a participation mark. Edit that one instead.", "lessonId");
  }
  const next: Mark = {
    id: existing?.id ?? rid("mk"),
    learnerId: input.learnerId,
    track: input.track,
    kind: input.kind,
    title: input.title.trim(),
    week: input.week,
    date: input.date,
    score: input.score,
    outOf: input.outOf,
    comment: input.comment?.trim() || undefined,
    source: input.lessonId ? { ...existing?.source, lessonId: input.lessonId } : existing?.source,
    gradedBy,
    gradedAt: nowIso(),
  };
  if (existing) d.marks = d.marks.map((m) => (m.id === existing.id ? next : m));
  else d.marks.push(next);
  return next;
}

export function deleteMark(d: AppState, markId: string) {
  d.marks = d.marks.filter((m) => m.id !== markId);
}

/** Publishes (or re-publishes) the weekly report for one learner. */
export function publishReport(d: AppState, input: Omit<ReportCard, "id" | "publishedAt">) {
  const existing = d.reports.find((r) => r.learnerId === input.learnerId && r.week === input.week);
  const next: ReportCard = { ...input, id: existing?.id ?? rid("rep"), publishedAt: nowIso() };
  d.reports = existing ? d.reports.map((r) => (r.id === existing.id ? next : r)) : [...d.reports, next];
  return next;
}

/** Sets the Google Meet link for a class, or for every upcoming class of that track in the cohort. */
export function setLessonMeetLink(d: AppState, lessonId: string, raw: string, applyToTrack: boolean) {
  const url = normalizeMeetLink(raw);
  if (!url) throw new ApiError("invalid", "Paste a Google Meet link, for example https://meet.google.com/abc-defg-hij.", "meetingUrl");
  const l = d.lessons.find((x) => x.id === lessonId);
  if (!l) throw new ApiError("invalid", "Lesson not found.");
  const today = cohortToday();
  const targets = applyToTrack
    ? d.lessons.filter((x) => x.cohortId === l.cohortId && x.track === l.track && (x.id === l.id || x.date >= today))
    : [l];
  targets.forEach((x) => {
    x.meetingUrl = url;
    x.updatedAt = nowIso();
  });
  return targets.length;
}

/** Saves the register for one class. Every learner on the roster needs a status. */
export function saveRegister(d: AppState, lessonId: string, lines: RegisterLine[], takenBy: string) {
  const l = d.lessons.find((x) => x.id === lessonId);
  if (!l) throw new ApiError("invalid", "Class not found.");
  if (l.session === "cancelled") throw new ApiError("invalid", "This class was cancelled, so it has no register.");
  const missing = lines.filter((x) => !x.status);
  if (missing.length) throw new ApiError("invalid", "Choose a status for every student before saving.");
  for (const x of lines) {
    if (x.status === "late" && x.minutesLate !== undefined && !(x.minutesLate >= 1 && x.minutesLate <= l.durationMin)) {
      throw new ApiError("invalid", `Minutes late must be between 1 and ${l.durationMin}.`, `late-${x.learnerId}`);
    }
  }
  const at = nowIso();
  d.attendance = d.attendance.filter((a) => !(a.lessonId === lessonId && lines.some((x) => x.learnerId === a.learnerId)));
  for (const x of lines) {
    d.attendance.push({
      lessonId,
      learnerId: x.learnerId,
      status: x.status,
      minutesLate: x.status === "late" ? x.minutesLate : undefined,
      note: x.note?.trim() || undefined,
      takenBy,
      takenAt: at,
    });
  }
  return lines.length;
}

/** Confirmed check: persists the attempt and updates vocabulary metrics once confirmed. */
export function checkPracticeAnswer(d: AppState, learnerId: string, practiceId: string, q: PracticeQuestion, title: string) {
  const pp = ensurePractice(d, learnerId, practiceId);
  const a = pp.answers[q.id] ?? blankAnswer();
  const given = q.type === "phrase_builder" ? a.sequence ?? [] : a.selected ? [a.selected] : [];
  if (given.length === 0) throw new ApiError("invalid", "Choose an answer first.");
  const correct = given.length === q.correct.length && given.every((g, i) => g === q.correct[i]);
  const tries = a.tries + 1;
  const independent = correct && tries === 1 && !a.hintUsed;
  pp.answers[q.id] = { ...a, tries, status: correct ? "correct" : "incorrect", independent: correct ? independent : undefined };
  pp.updatedAt = nowIso();
  const prog = ensureProgress(d, learnerId);
  const prev = prog.vocab[q.vocabId];
  prog.vocab[q.vocabId] = {
    practised: true,
    independent: (prev?.independent ?? false) || independent,
    hintAssisted: (prev?.hintAssisted ?? false) || (correct && a.hintUsed),
    updatedAt: nowIso(),
  };
  prog.lastActivity = { title: `${title} — practice`, href: `/learn/practice/${practiceId}`, at: nowIso() };
  return correct;
}

export function goToQuestion(d: AppState, learnerId: string, practiceId: string, index: number, total: number) {
  const pp = ensurePractice(d, learnerId, practiceId);
  if (index >= total) {
    pp.completed = true;
    pp.currentIndex = total - 1;
    recordQuizMark(d, learnerId, practiceId);
  } else {
    pp.currentIndex = index;
    // later recall checks start without any hint already shown
    const practice = d.practices.find((p) => p.id === practiceId);
    const qid = practice?.questions[index]?.id;
    if (qid && pp.answers[qid]) pp.answers[qid].hintShown = false;
  }
  pp.updatedAt = nowIso();
}

export function setLessonComplete(d: AppState, learnerId: string, lessonId: string, done: boolean) {
  const p = ensureProgress(d, learnerId);
  p.lessonsComplete = done ? Array.from(new Set([...p.lessonsComplete, lessonId])) : p.lessonsComplete.filter((x) => x !== lessonId);
}

export function saveAssignmentDraft(d: AppState, learnerId: string, assignmentId: string, text: string, recording?: Attempt["recording"]) {
  d.drafts[`${learnerId}:${assignmentId}`] = { text, recording, savedAt: nowIso() };
}

export function submitAttempt(d: AppState, learnerId: string, assignmentId: string, payload: { text: string; recording?: Attempt["recording"] }, clientKey: string) {
  const existing = d.attempts.find((a) => a.id === clientKey);
  if (existing) return existing; // duplicate request returns the existing submission
  const prior = d.attempts.filter((a) => a.learnerId === learnerId && a.assignmentId === assignmentId);
  const last = prior.sort((a, b) => b.number - a.number)[0];
  if (last && (last.status === "submitted" || !last.feedback?.revisionAllowed)) {
    throw new ApiError("conflict", "This assignment has already been sent. Your teacher will review it.");
  }
  const attempt = {
    id: clientKey,
    assignmentId,
    learnerId,
    number: (last?.number ?? 0) + 1,
    text: payload.text.trim(),
    recording: payload.recording,
    submittedAt: nowIso(),
    status: "submitted" as const,
    feedbackSeen: false,
  };
  d.attempts.push(attempt);
  delete d.drafts[`${learnerId}:${assignmentId}`];
  const asg = d.assignments.find((a) => a.id === assignmentId);
  ensureProgress(d, learnerId).lastActivity = { title: asg?.title ?? "Assignment", href: `/learn/assignments/${assignmentId}`, at: nowIso() };
  return attempt;
}

export function markStoryRead(d: AppState, learnerId: string, storyId: string) {
  const p = ensureProgress(d, learnerId);
  if (!p.storiesRead[storyId]) p.storiesRead[storyId] = nowIso();
}

/** Records that a learner pressed Join class. Local-only so the new tab opens without waiting. */
export function recordJoin(d: AppState, lessonId: string, learnerId: string) {
  if (!d.joins.some((j) => j.lessonId === lessonId && j.learnerId === learnerId)) d.joins.push({ lessonId, learnerId, at: nowIso() });
}

/** Local, unconfirmed selection (saved so a refresh restores it). */
export function setPracticeSelection(d: AppState, learnerId: string, practiceId: string, qid: string, patch: Partial<Pick<AnswerState, "selected" | "sequence">>) {
  const pp = ensurePractice(d, learnerId, practiceId);
  const a = pp.answers[qid] ?? blankAnswer();
  pp.answers[qid] = { ...a, ...patch, status: a.status === "correct" ? "correct" : "unanswered" };
  pp.updatedAt = nowIso();
}

export function showHint(d: AppState, learnerId: string, practiceId: string, qid: string, visible: boolean) {
  const pp = ensurePractice(d, learnerId, practiceId);
  const a = pp.answers[qid] ?? blankAnswer();
  pp.answers[qid] = { ...a, hintShown: visible, hintUsed: a.hintUsed || visible };
}

export function recordReplay(d: AppState, learnerId: string, practiceId: string, qid: string) {
  const pp = ensurePractice(d, learnerId, practiceId);
  const a = pp.answers[qid] ?? blankAnswer();
  pp.answers[qid] = { ...a, replays: a.replays + 1 };
}

export function retryQuestion(d: AppState, learnerId: string, practiceId: string, qid: string) {
  const pp = ensurePractice(d, learnerId, practiceId);
  const a = pp.answers[qid] ?? blankAnswer();
  pp.answers[qid] = { ...a, status: "unanswered", selected: undefined, sequence: [] };
}

/** Start a fresh recall round; vocabulary metrics are kept (each item counted once per metric). */
export function restartPractice(d: AppState, learnerId: string, practiceId: string) {
  const p = ensureProgress(d, learnerId);
  p.practice[practiceId] = { currentIndex: 0, answers: {}, completed: false, startedAt: nowIso(), updatedAt: nowIso() };
}

export interface AssignmentInput {
  title: string;
  instructions: string;
  responseType: Assignment["responseType"];
  dueDate?: string;
}

/** Creates or edits the one assignment attached to a lesson. */
export function saveAssignment(d: AppState, lessonId: string, input: AssignmentInput) {
  const l = d.lessons.find((x) => x.id === lessonId);
  if (!l) throw new ApiError("invalid", "Lesson not found.");
  if (input.title.trim().length < 2) throw new ApiError("invalid", "Add a title.", "title");
  if (input.instructions.trim().length < 5) throw new ApiError("invalid", "Add instructions.", "instructions");
  if (input.dueDate && !isValidYmd(input.dueDate)) throw new ApiError("invalid", "Choose a due date.", "dueDate");
  const current = d.assignments.find((a) => a.id === l.assignmentId);
  if (current && current.responseType !== input.responseType && d.attempts.some((a) => a.assignmentId === current.id)) {
    throw new ApiError("conflict", "Students have already answered, so the answer type can’t change.", "responseType");
  }
  const next: Assignment = {
    lateAllowed: true,
    maxChars: 1500,
    ...current,
    id: current?.id ?? rid("asg"),
    lessonId,
    track: l.track,
    title: input.title.trim(),
    instructions: input.instructions.trim(),
    responseType: input.responseType,
    dueDate: input.dueDate || undefined,
  };
  d.assignments = current ? d.assignments.map((a) => (a.id === current.id ? next : a)) : [...d.assignments, next];
  l.assignmentId = next.id;
  return next;
}

export interface MessageInput {
  enrollmentId: string;
  author: "family" | "teacher";
  authorName: string;
  kind?: ChatMessageKind;
  body: string;
}

export function checkMessage(input: Pick<MessageInput, "kind" | "body">, fileCount: number) {
  const body = input.body.trim();
  const kind = input.kind ?? "message";
  if (kind === "message" && !body && !fileCount) throw new ApiError("invalid", "Write a message or attach a file.", "body");
  if (kind === "payment_proof" && !fileCount) throw new ApiError("invalid", "Attach a screenshot or receipt of the transfer.", "files");
  if ((kind === "bank_request" || kind === "bank_details") && fileCount) throw new ApiError("invalid", "Bank details messages can’t include files.");
  if (body.length > 4000) throw new ApiError("invalid", "Messages can be up to 4,000 characters.", "body");
}

/** Adds a message about one enrollment, creating the conversation on first use. */
export function postMessage(d: AppState, input: MessageInput, attachments: Asset[]) {
  checkMessage(input, attachments.length);
  const kind = input.kind ?? "message";
  const e = d.enrollments.find((x) => x.id === input.enrollmentId);
  if (!e || !canChat(e)) {
    throw new ApiError("forbidden", "This conversation is closed because the enrollment is no longer active.");
  }
  if (input.author === "family" && kind === "bank_details") throw new ApiError("forbidden", "Only the teacher can share bank details.");
  if (input.author === "teacher" && (kind === "bank_request" || kind === "payment_proof")) throw new ApiError("invalid", "That message type is for families.");
  const at = nowIso();
  let t = d.threads.find((x) => x.enrollmentId === e.id);
  if (!t) {
    t = { id: rid("th"), enrollmentId: e.id, familyId: e.familyId, createdAt: at, lastMessageAt: at };
    d.threads.push(t);
  }
  const msg: ChatMessage = { id: rid("msg"), threadId: t.id, kind, author: input.author, authorName: input.authorName, body: input.body.trim(), attachments, sentAt: at };
  d.messages.push(msg);
  t.lastMessageAt = at;
  if (input.author === "family") t.familyReadAt = at;
  else t.teacherReadAt = at;
  return msg;
}

/** Advances one side's read position. */
export function markThreadRead(d: AppState, threadId: string, who: "family" | "teacher") {
  const t = d.threads.find((x) => x.id === threadId);
  if (!t) return;
  if (who === "family") t.familyReadAt = t.lastMessageAt;
  else t.teacherReadAt = t.lastMessageAt;
}

export function markFeedbackSeen(d: AppState, attemptId: string) {
  const t = d.attempts.find((x) => x.id === attemptId);
  if (t) t.feedbackSeen = true;
}
