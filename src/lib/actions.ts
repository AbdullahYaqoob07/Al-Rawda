"use client";

import { ApiError, getState, mutate, update } from "./store";
import { getSession, setSession } from "./session";
import { publish, withdraw } from "./remote-materials";
import { fetchAuthStatus, knownAuthMode, endServerSession } from "./auth-client";
import { DEMO } from "./fixtures";
import { addDays, cohortToday, isValidYmd } from "./dates";
import { governingEnrollment, storySlotConflict } from "./selectors";
import { quizPoints } from "./grades";
import { deleteBlob, storeFiles } from "./files";
import { canChat } from "./messages";
import type {
  AgeBand,
  AppState,
  AnswerState,
  Asset,
  ChatMessage,
  ChatMessageKind,
  Resource,
  AssessmentKind,
  AttendanceStatus,
  Lesson,
  LearnerProgress,
  Mark,
  PracticeQuestion,
  ReportCard,
  SessionState,
  Story,
  Track,
} from "./types";

const nowIso = () => new Date().toISOString();
const rid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_TTL_MIN = 30;
const LINK_TTL_MIN = 15;

function ensureProgress(d: AppState, learnerId: string): LearnerProgress {
  if (!d.progress[learnerId]) d.progress[learnerId] = { vocab: {}, lessonsComplete: [], storiesRead: {}, practice: {} };
  return d.progress[learnerId];
}

/* ============================== Identity ============================== */

export function normalizeEmail(e: string) {
  return e.trim().toLowerCase();
}

/** Always resolves with a neutral result; the token is only exposed for the demo "open link" action. */
export function requestMagicLink(role: "teacher" | "family", email: string) {
  return mutate(
    (d) => {
      const token = rid("lnk");
      d.magicLinks = d.magicLinks.filter((l) => !(l.email === normalizeEmail(email) && l.role === role && !l.used));
      d.magicLinks.push({ token, role, email: normalizeEmail(email), createdAt: nowIso(), used: false });
      d.magicLinks = d.magicLinks.slice(-20);
      return token;
    },
    { key: `link:${role}`, delay: 500 },
  );
}

export type VerifyResult = { ok: true; role: "teacher" | "family" } | { ok: false; reason: "expired" | "not_allowed" };

export function verifyMagicLink(token: string): Promise<VerifyResult> {
  return mutate((d) => {
    const link = d.magicLinks.find((l) => l.token === token);
    if (!link || link.used || Date.now() - Date.parse(link.createdAt) > LINK_TTL_MIN * 60_000) {
      return { ok: false, reason: "expired" } as VerifyResult;
    }
    link.used = true;
    if (link.role === "teacher") {
      if (!DEMO.invitedTeachers.includes(link.email)) return { ok: false, reason: "not_allowed" } as VerifyResult;
      setSession({ role: "teacher", email: link.email, name: DEMO.teacherName });
      return { ok: true, role: "teacher" } as VerifyResult;
    }
    let fam = d.families.find((f) => f.email === link.email);
    if (!fam) {
      fam = { id: rid("fam"), adultName: "", email: link.email, createdAt: nowIso() };
      d.families.push(fam);
    }
    setSession({ role: "family", familyId: fam.id });
    return { ok: true, role: "family" } as VerifyResult;
  });
}

/**
 * Server sign-in (D1): mirrors the signed-in adult into the browser session the areas read.
 * The server decides the role; a family is matched to its household by email, or created empty.
 */
export function adoptServerUser(user: { role: "teacher" | "family"; email: string; name: string }) {
  const email = normalizeEmail(user.email);
  if (user.role === "teacher") {
    setSession({ role: "teacher", email, name: user.name.trim() || email });
    return;
  }
  let familyId = getState().families.find((f) => f.email === email)?.id;
  if (!familyId) {
    const id = rid("fam");
    update((d) => {
      d.families.push({ id, adultName: user.name.trim(), email, createdAt: nowIso() });
    });
    familyId = id;
  }
  setSession({ role: "family", familyId });
}

/** True when the browser session already reflects this server user. */
export function sessionMatchesServerUser(user: { role: "teacher" | "family"; email: string }) {
  const s = getSession();
  const email = normalizeEmail(user.email);
  if (!s) return false;
  if (s.role === "teacher") return user.role === "teacher" && s.email === email;
  if (s.role === "family") return user.role === "family" && getState().families.find((f) => f.id === s.familyId)?.email === email;
  return false;
}

/** Demo helper: creates an already-expired link to exercise the recovery screen. */
export function createExpiredLink(role: "teacher" | "family", email: string) {
  const token = rid("lnk");
  update((d) => {
    d.magicLinks.push({ token, role, email: normalizeEmail(email), createdAt: new Date(Date.now() - 60 * 60_000).toISOString(), used: false });
  });
  return token;
}

export function normalizeCode(raw: string) {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
export function formatCode(code: string) {
  return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

export async function issueClassroomCode(learnerId: string) {
  let issued="";
  if((knownAuthMode()??(await fetchAuthStatus()).mode)!=="demo"){
    if(governingEnrollment(getState(),learnerId)?.status!=="confirmed") throw new ApiError("forbidden","Enrollment is not confirmed.");
    const res=await fetch("/api/v1/session",{method:"POST",headers:{"x-classroom-learner":learnerId}});
    if(!res.ok) throw new ApiError("failed","We couldn’t create a code. Try again.");
    issued=((await res.json()) as {data:string}).data;
  }
  return mutate((d) => {
    const enr = governingEnrollment(d, learnerId);
    if (enr?.status !== "confirmed") throw new ApiError("forbidden", "Classroom codes are available once the enrollment is confirmed.");
    let code = issued;
    if(!issued) for (let i = 0; i < 6; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    // A new code invalidates the previous one for this learner.
    d.codes = d.codes.filter((c) => c.learnerId !== learnerId);
    const issuedAt = nowIso();
    d.codes.push({ code, learnerId, issuedAt, expiresAt: new Date(Date.now() + CODE_TTL_MIN * 60_000).toISOString(), used: false });
    return code;
  });
}

export const STUDENT_CODE_ERROR = "This classroom code is invalid or expired. Ask your parent or guardian for a new code.";

function usableCode(d: AppState, raw: string) {
  const rec = d.codes.find((c) => c.code === normalizeCode(raw));
  const valid = rec && !rec.used && Date.parse(rec.expiresAt) > Date.now() && governingEnrollment(d, rec.learnerId)?.status === "confirmed";
  return valid ? rec : null;
}

/**
 * Student sign-in with a classroom code. A child is about to use this browser, so any adult server
 * session on it is revoked first. If that fails, the code stays unused and nothing changes.
 */
export async function enterWithCode(raw: string) {
  if((knownAuthMode()??(await fetchAuthStatus()).mode)!=="demo"){
    const learnerId=await endServerSession("handoff",undefined,normalizeCode(raw));
    if(!learnerId) throw new ApiError("invalid",STUDENT_CODE_ERROR);
    update(d=>{for(const c of d.codes) if(c.code===normalizeCode(raw)) c.used=true});
    setSession({role:"student",learnerId});
    return learnerId;
  }
  await mutate((d) => {
    const recent = d.codeAttempts.filter((a) => Date.now() - Date.parse(a.at) < 60_000);
    if (recent.length >= 6) {
      throw new ApiError("rate_limited", "Too many tries. Wait a minute, then try again or ask for a new code.");
    }
    d.codeAttempts = [...recent, { at: nowIso() }];
    if (!usableCode(d, raw)) throw new ApiError("invalid", STUDENT_CODE_ERROR, "code");
  });
  await endServerSession("handoff");
  return mutate(
    (d) => {
      const rec = usableCode(d, raw); // re-checked: another tab may have used it meanwhile
      if (!rec) throw new ApiError("invalid", STUDENT_CODE_ERROR, "code");
      rec.used = true;
      d.codeAttempts = [];
      setSession({ role: "student", learnerId: rec.learnerId });
      return rec.learnerId;
    },
    { delay: 0 },
  );
}

/**
 * Shared-device handoff: the adult opens the classroom for one learner. The family's server session in
 * this browser is revoked first (backend spec, `POST /family/learners/:id/handoff`); if that fails, the
 * family stays signed in and the classroom doesn't open.
 */
export async function enterClassroomAsFamily(learnerId: string) {
  await mutate((d) => {
    if (governingEnrollment(d, learnerId)?.status !== "confirmed") {
      throw new ApiError("forbidden", "This learner’s enrollment isn’t confirmed yet.");
    }
  });
  await endServerSession("handoff",learnerId);
  setSession({ role: "student", learnerId });
  return learnerId;
}

/** Ends the server session first; the browser session is cleared only once the server confirms. */
export async function signOut() {
  await endServerSession("sign_out");
  setSession(null);
}

/* ============================== Family ============================== */

export interface LearnerStepInput {
  learnerId?: string;
  displayName: string;
  ageBand: AgeBand;
  accessNote?: string;
}

export function saveEnrollmentLearner(familyId: string, input: LearnerStepInput, enrollmentId?: string) {
  return mutate(
    (d) => {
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
      let enr = enrollmentId ? d.enrollments.find((e) => e.id === enrollmentId && e.familyId === familyId) : undefined;
      if (!enr) {
        const n = 1061 + d.enrollments.length;
        enr = {
          id: rid("enr"),
          reference: `AR-${n}`,
          familyId,
          learnerId,
          cohortId: null,
          status: "draft",
          draftStep: 2,
          amountCents: d.cohorts[0].feeCents,
          currency: d.cohorts[0].currency,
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
    },
    { key: `enroll-learner:${enrollmentId ?? "new"}` },
  );
}

export function saveEnrollmentCohort(enrollmentId: string, cohortId: string) {
  return mutate((d) => {
    const enr = d.enrollments.find((e) => e.id === enrollmentId);
    const cohort = d.cohorts.find((c) => c.id === cohortId);
    if (!enr) throw new ApiError("invalid", "We couldn’t find this enrollment.");
    if (!cohort || cohort.status !== "open" || cohort.seatsTaken >= cohort.capacity) {
      throw new ApiError("conflict", "This cohort filled up. Choose another time.", "cohortId");
    }
    enr.cohortId = cohortId;
    enr.amountCents = cohort.feeCents;
    enr.currency = cohort.currency;
    enr.draftStep = 3;
  });
}

export function submitEnrollment(enrollmentId: string) {
  return mutate(
    (d) => {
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
    },
    { key: `enroll-submit:${enrollmentId}` },
  );
}

export function discardEnrollmentDraft(enrollmentId: string) {
  return mutate((d) => {
    d.enrollments = d.enrollments.filter((e) => !(e.id === enrollmentId && e.status === "draft"));
  });
}

export function updateLearnerProfile(learnerId: string, displayName: string, ageBand: AgeBand) {
  return mutate((d) => {
    const l = d.learners.find((x) => x.id === learnerId);
    if (!l) throw new ApiError("invalid", "Learner not found.");
    l.displayName = displayName.trim();
    l.ageBand = ageBand;
  });
}

export function updateAdultName(familyId: string, name: string) {
  return mutate((d) => {
    const f = d.families.find((x) => x.id === familyId);
    if (f) f.adultName = name.trim();
  });
}

/* ============================== Teacher ============================== */

export function confirmEnrollment(enrollmentId: string) {
  return mutate(
    (d) => {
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
    },
    { key: `confirm:${enrollmentId}` },
  );
}

export function requestCorrection(enrollmentId: string, reason: string) {
  return mutate((d) => {
    const enr = d.enrollments.find((e) => e.id === enrollmentId);
    if (!enr) throw new ApiError("invalid", "Enrollment not found.");
    if (enr.status !== "pending") throw new ApiError("conflict", "Only pending enrollments can be sent back for correction.");
    enr.status = "needs_action";
    enr.issue = reason.trim();
    enr.history.push({ at: nowIso(), label: "Instructor requested a correction" });
  });
}

export function setLessonSession(lessonId: string, session: SessionState, newSlot?: { date: string; time: string }) {
  return mutate((d) => {
    const l = d.lessons.find((x) => x.id === lessonId);
    if (!l) throw new ApiError("invalid", "Lesson not found.");
    if (session === "rescheduled") {
      if (!newSlot || !isValidYmd(newSlot.date)) throw new ApiError("invalid", "Enter the new date as YYYY-MM-DD.", "date");
      l.rescheduledFrom = { date: l.date, time: l.time };
      l.date = newSlot.date;
      l.time = newSlot.time;
    }
    l.session = session;
    l.updatedAt = nowIso();
  });
}

export function saveLesson(lesson: Lesson, opts: { expectedUpdatedAt?: string } = {}) {
  return mutate(
    (d) => {
      const idx = d.lessons.findIndex((x) => x.id === lesson.id);
      if (idx >= 0 && opts.expectedUpdatedAt && d.lessons[idx].updatedAt !== opts.expectedUpdatedAt) {
        throw new ApiError("conflict", "This lesson was changed in another tab. Reload the latest version or copy your changes.");
      }
      const next = { ...lesson, updatedAt: nowIso() };
      if (idx >= 0) d.lessons[idx] = next;
      else d.lessons.push(next);
      return next;
    },
    { key: `lesson:${lesson.id}` },
  );
}

export function setLessonPublished(lessonId: string, published: boolean) {
  return mutate((d) => {
    const l = d.lessons.find((x) => x.id === lessonId);
    if (!l) throw new ApiError("invalid", "Lesson not found.");
    l.status = published ? "published" : "draft";
    l.publishedAt = published ? nowIso() : undefined;
    l.updatedAt = nowIso();
    return l;
  });
}

export function savePracticeQuestions(practiceId: string, lessonId: string, title: string, questions: PracticeQuestion[]) {
  return mutate((d) => {
    const p = d.practices.find((x) => x.id === practiceId);
    if (p) {
      p.title = title;
      p.questions = questions;
    } else {
      d.practices.push({ id: practiceId, lessonId, title, questions });
      const l = d.lessons.find((x) => x.id === lessonId);
      if (l) l.practiceId = practiceId;
    }
  });
}

export function saveStory(story: Story) {
  return mutate(
    (d) => {
      if (story.date && (story.status === "scheduled" || story.status === "reviewed")) {
        const clash = storySlotConflict(d, story);
        if (clash) throw new ApiError("conflict", clash.id, "date");
      }
      const next = { ...story, updatedAt: nowIso() };
      const idx = d.stories.findIndex((x) => x.id === story.id);
      if (idx >= 0) d.stories[idx] = next;
      else d.stories.push(next);
      return next;
    },
    { key: `story:${story.id}` },
  );
}

export function newId(prefix: string) {
  return rid(prefix);
}

/** Marks the attempt and records the homework mark. A later attempt's mark replaces the earlier one for the same assignment. */
export function sendFeedback(
  attemptId: string,
  nextStep: string,
  revisionAllowed: boolean,
  reviewer: string,
  result: { score: number; outOf: number },
) {
  return mutate(
    (d) => {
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
    },
    { key: `feedback:${attemptId}` },
  );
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

/** Teacher-entered mark (recitation, participation, oral checks). Saving again with the same id edits it. */
export function saveMark(input: MarkInput, gradedBy: string) {
  return mutate(
    (d) => {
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
    },
    { key: `mark:${input.id ?? input.learnerId + input.title}` },
  );
}

export function deleteMark(markId: string) {
  return mutate((d) => {
    d.marks = d.marks.filter((m) => m.id !== markId);
  });
}

/** Publishes (or re-publishes) the weekly report for one learner. */
export function publishReport(input: Omit<ReportCard, "id" | "publishedAt">) {
  return mutate(
    (d) => {
      const existing = d.reports.find((r) => r.learnerId === input.learnerId && r.week === input.week);
      const next: ReportCard = { ...input, id: existing?.id ?? rid("rep"), publishedAt: nowIso() };
      d.reports = existing ? d.reports.map((r) => (r.id === existing.id ? next : r)) : [...d.reports, next];
      return next;
    },
    { key: `report:${input.learnerId}:${input.week}` },
  );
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

/** Sets the Google Meet link for a class, or for every upcoming class of that track in the cohort. */
export function setLessonMeetLink(lessonId: string, raw: string, applyToTrack: boolean) {
  return mutate((d) => {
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
  });
}

/** Records that a learner pressed Join class. Local-only so the new tab opens without waiting. */
export function recordJoin(lessonId: string, learnerId: string) {
  update((d) => {
    if (!d.joins.some((j) => j.lessonId === lessonId && j.learnerId === learnerId)) d.joins.push({ lessonId, learnerId, at: nowIso() });
  });
}

export interface RegisterLine {
  learnerId: string;
  status: AttendanceStatus;
  minutesLate?: number;
  note?: string;
}

/** Saves the register for one class. Every learner on the roster needs a status. */
export function saveRegister(lessonId: string, lines: RegisterLine[], takenBy: string) {
  return mutate(
    (d) => {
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
    },
    { key: `register:${lessonId}` },
  );
}

/* ============================== Messages ============================== */

export interface SendMessageInput {
  enrollmentId: string;
  author: "family" | "teacher";
  authorName: string;
  kind?: ChatMessageKind;
  body: string;
  files: File[];
}

/** Sends a message (and any files) about one enrollment, creating the conversation on first use. */
export async function sendMessage(input: SendMessageInput) {
  const body = input.body.trim();
  const kind = input.kind ?? "message";
  if (kind === "message" || kind === "payment_proof") {
    if (!body && input.files.length === 0) throw new ApiError("invalid", "Write a message or attach a file.", "body");
  }
  if (kind === "payment_proof" && input.files.length === 0) throw new ApiError("invalid", "Attach a screenshot or receipt of the transfer.", "files");
  if ((kind === "bank_request" || kind === "bank_details") && input.files.length) throw new ApiError("invalid", "Bank details messages can’t include files.");
  if (body.length > 4000) throw new ApiError("invalid", "Messages can be up to 4,000 characters.", "body");
  const assets = input.files.length ? await storeFiles(input.files, input.authorName, () => rid("as")) : [];
  try {
    return await mutate(
      (d) => {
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
        const msg: ChatMessage = { id: rid("msg"), threadId: t.id, kind, author: input.author, authorName: input.authorName, body, attachments: assets, sentAt: at };
        d.messages.push(msg);
        t.lastMessageAt = at;
        if (input.author === "family") t.familyReadAt = at;
        else t.teacherReadAt = at;
        return msg;
      },
      { delay: 380 },
    );
  } catch (e) {
    await Promise.all(assets.map((a) => deleteBlob(a.id).catch(() => undefined)));
    throw e;
  }
}

/** Advances one side's read position. Local only, so opening a conversation never waits. */
export function markThreadRead(threadId: string, who: "family" | "teacher") {
  const t = getState().threads.find((x) => x.id === threadId);
  if (!t) return;
  const last = t.lastMessageAt;
  const seen = who === "family" ? t.familyReadAt : t.teacherReadAt;
  if (seen && seen >= last) return;
  update((d) => {
    const x = d.threads.find((y) => y.id === threadId);
    if (!x) return;
    if (who === "family") x.familyReadAt = last;
    else x.teacherReadAt = last;
  });
}

/* ============================== Materials ============================== */

export interface ResourceInput {
  id?: string;
  title: string;
  description?: string;
  track?: Track;
  cohortIds: string[];
  lessonIds: string[];
  keepFiles: Asset[];
  newFiles: File[];
}

/** Uploads a material once and shares it with every selected cohort and class. Saving with an id edits it. */
export async function saveResource(input: ResourceInput, uploadedBy: string) {
  const title = input.title.trim();
  const description = input.description?.trim() ?? "";
  if (title.length < 2 || title.length > 120) throw new ApiError("invalid", "Give the material a title of 2 to 120 characters.", "title");
  if (description.length > 600) throw new ApiError("invalid", "Keep the description under 600 characters.", "description");
  if (!input.cohortIds.length && !input.lessonIds.length) throw new ApiError("invalid", "Choose at least one cohort or class.", "audience");
  if (!input.keepFiles.length && !input.newFiles.length) throw new ApiError("invalid", "Add at least one file.", "files");
  if (input.keepFiles.length + input.newFiles.length > 10) throw new ApiError("invalid", "A material can have up to 10 files.", "files");
  if(knownAuthMode()==="server") return publish(input);
  const added = input.newFiles.length ? await storeFiles(input.newFiles, uploadedBy, () => rid("as")) : [];
  let removed: Asset[] = [];
  try {
    const saved = await mutate((d) => {
      const at = nowIso();
      for (const c of input.cohortIds) if (!d.cohorts.some((x) => x.id === c)) throw new ApiError("conflict", "One of the selected cohorts no longer exists. Check the audience.", "audience");
      const lessons = input.lessonIds.map((id) => d.lessons.find((l) => l.id === id));
      if (lessons.some((l) => !l)) throw new ApiError("conflict", "One of the selected classes no longer exists. Check the audience.", "audience");
      // A class inside a cohort that is already shared in full adds nothing, so keep the list tidy.
      const lessonIds = [...new Set(lessons.filter((l) => !input.cohortIds.includes(l!.cohortId)).map((l) => l!.id))];
      const existing = input.id ? d.resources.find((r) => r.id === input.id) : undefined;
      if (input.id && !existing) throw new ApiError("conflict", "This material was removed. Upload it again.");
      removed = existing ? existing.files.filter((f) => !input.keepFiles.some((k) => k.id === f.id)) : [];
      const next: Resource = {
        id: existing?.id ?? rid("res"),
        title,
        description: description || undefined,
        track: input.track,
        files: [...input.keepFiles, ...added],
        cohortIds: [...new Set(input.cohortIds)],
        lessonIds,
        uploadedBy,
        uploadedAt: existing?.uploadedAt ?? at,
        updatedAt: at,
      };
      d.resources = existing ? d.resources.map((r) => (r.id === existing.id ? next : r)) : [next, ...d.resources];
      return next;
    });
    await Promise.all(removed.filter((f) => !f.seedUrl).map((f) => deleteBlob(f.id).catch(() => undefined)));
    return saved;
  } catch (e) {
    await Promise.all(added.map((a) => deleteBlob(a.id).catch(() => undefined)));
    throw e;
  }
}

/** Withdraws a material from every cohort and class it was shared with. */
export async function deleteResource(id: string) {
  if(knownAuthMode()==="server") return withdraw(id);
  let files: Asset[] = [];
  await mutate((d) => {
    files = d.resources.find((r) => r.id === id)?.files ?? [];
    d.resources = d.resources.filter((r) => r.id !== id);
  });
  await Promise.all(files.filter((f) => !f.seedUrl).map((f) => deleteBlob(f.id).catch(() => undefined)));
}

/* ============================== Learner ============================== */

export function setDemoFailNext(v: boolean) {
  update((d) => {
    d.demo.failNext = v;
  });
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

/** Local, unconfirmed selection (saved so a refresh restores it). */
export function setPracticeSelection(learnerId: string, practiceId: string, qid: string, patch: Partial<Pick<AnswerState, "selected" | "sequence">>) {
  update((d) => {
    const pp = ensurePractice(d, learnerId, practiceId);
    const a = pp.answers[qid] ?? blankAnswer();
    pp.answers[qid] = { ...a, ...patch, status: a.status === "correct" ? "correct" : "unanswered" };
    pp.updatedAt = nowIso();
  });
}

export function showHint(learnerId: string, practiceId: string, qid: string, visible: boolean) {
  update((d) => {
    const pp = ensurePractice(d, learnerId, practiceId);
    const a = pp.answers[qid] ?? blankAnswer();
    pp.answers[qid] = { ...a, hintShown: visible, hintUsed: a.hintUsed || visible };
  });
}

export function recordReplay(learnerId: string, practiceId: string, qid: string) {
  update((d) => {
    const pp = ensurePractice(d, learnerId, practiceId);
    const a = pp.answers[qid] ?? blankAnswer();
    pp.answers[qid] = { ...a, replays: a.replays + 1 };
  });
}

/** Confirmed check: persists the attempt and updates vocabulary metrics once confirmed. */
export function checkPracticeAnswer(learnerId: string, practiceId: string, q: PracticeQuestion, title: string) {
  return mutate(
    (d) => {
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
    },
    { key: `check:${learnerId}:${practiceId}:${q.id}` },
  );
}

export function retryQuestion(learnerId: string, practiceId: string, qid: string) {
  update((d) => {
    const pp = ensurePractice(d, learnerId, practiceId);
    const a = pp.answers[qid] ?? blankAnswer();
    pp.answers[qid] = { ...a, status: "unanswered", selected: undefined, sequence: [] };
  });
}

export function goToQuestion(learnerId: string, practiceId: string, index: number, total: number) {
  return mutate((d) => {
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
  }, { delay: 150 });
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

/** Start a fresh recall round; vocabulary metrics are kept (each item counted once per metric). */
export function restartPractice(learnerId: string, practiceId: string) {
  update((d) => {
    const p = ensureProgress(d, learnerId);
    p.practice[practiceId] = { currentIndex: 0, answers: {}, completed: false, startedAt: nowIso(), updatedAt: nowIso() };
  });
}

export function setLessonComplete(learnerId: string, lessonId: string, done: boolean) {
  return mutate((d) => {
    const p = ensureProgress(d, learnerId);
    p.lessonsComplete = done ? Array.from(new Set([...p.lessonsComplete, lessonId])) : p.lessonsComplete.filter((x) => x !== lessonId);
  });
}

export function saveAssignmentDraft(learnerId: string, assignmentId: string, text: string) {
  return mutate((d) => {
    d.drafts[`${learnerId}:${assignmentId}`] = { text, savedAt: nowIso() };
  }, { delay: 250 });
}

export function submitAttempt(
  learnerId: string,
  assignmentId: string,
  payload: { text: string; recording?: { name: string; source: "recorded" | "uploaded" | "in_class"; sizeKb?: number } },
  clientKey: string,
) {
  return mutate(
    (d) => {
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
    },
    { key: `submit:${clientKey}` },
  );
}

export function markFeedbackSeen(attemptId: string) {
  const a = getState().attempts.find((x) => x.id === attemptId);
  if (!a || a.feedbackSeen || a.status !== "reviewed") return;
  update((d) => {
    const t = d.attempts.find((x) => x.id === attemptId);
    if (t) t.feedbackSeen = true;
  });
}

export function markStoryRead(learnerId: string, storyId: string) {
  return mutate(
    (d) => {
      const p = ensureProgress(d, learnerId);
      if (!p.storiesRead[storyId]) p.storiesRead[storyId] = nowIso();
    },
    { key: `read:${learnerId}:${storyId}` },
  );
}
