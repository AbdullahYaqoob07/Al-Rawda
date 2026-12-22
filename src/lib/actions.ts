"use client";

import { accountChanged, ApiError, getState, mutate, run, runNow, update } from "./store";
import { getSession, setSession } from "./session";
import { publish, withdraw } from "./remote-materials";
import { fetchAuthStatus, knownAuthMode, endServerSession, type ServerUser } from "./auth-client";
import { checkMessage, rid, type AssignmentInput, type LearnerStepInput, type MarkInput, type MessageInput, type RegisterLine } from "./commands";
import { governingEnrollment } from "./selectors";
import { deleteBlob, storeFiles } from "./files";
import type {
  AgeBand,
  AnswerState,
  AppState,
  Asset,
  Attempt,
  Lesson,
  PracticeQuestion,
  ReportCard,
  Resource,
  SessionState,
  Story,
  Track,
} from "./types";

export { normalizeMeetLink } from "./commands";
export type { LearnerStepInput, MarkInput, RegisterLine } from "./commands";

const nowIso = () => new Date().toISOString();
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_TTL_MIN = 30;

/* ============================== Identity ============================== */

export function normalizeEmail(e: string) {
  return e.trim().toLowerCase();
}

/** Mirrors the signed-in adult into the browser session the areas read, and loads their data. */
export function adoptServerUser(user: ServerUser) {
  const email = normalizeEmail(user.email);
  accountChanged();
  if (user.role === "teacher") return setSession({ role: "teacher", email, name: user.name.trim() || email });
  setSession({ role: "family", familyId: knownAuthMode() === "demo" ? demoFamily(email, user.name) : user.id });
}

/** The demo matches a family by email, or creates an empty one. */
function demoFamily(email: string, name: string) {
  const found = getState().families.find((f) => f.email === email)?.id;
  if (found) return found;
  const id = rid("fam");
  update((d) => {
    d.families.push({ id, adultName: name.trim(), email, createdAt: nowIso() });
  });
  return id;
}

/** True when the browser session already reflects this server user. */
export function sessionMatchesServerUser(user: ServerUser) {
  const s = getSession();
  if (s?.role === "teacher") return user.role === "teacher" && s.email === normalizeEmail(user.email);
  return s?.role === "family" && user.role === "family" && s.familyId === user.id;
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
  const save = (d: AppState) => {
    const enr = governingEnrollment(d, learnerId);
    if (enr?.status !== "confirmed") throw new ApiError("forbidden", "Classroom codes are available once the enrollment is confirmed.");
    let code = issued;
    if(!issued) for (let i = 0; i < 6; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    // A new code invalidates the previous one for this learner.
    d.codes = d.codes.filter((c) => c.learnerId !== learnerId);
    const issuedAt = nowIso();
    d.codes.push({ code, learnerId, issuedAt, expiresAt: new Date(Date.now() + CODE_TTL_MIN * 60_000).toISOString(), used: false });
    return code;
  };
  if (!issued) return mutate(save);
  update((d) => void save(d));
  return issued;
}

export const STUDENT_CODE_ERROR = "This code is invalid or expired. Ask your parent for a new one.";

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
    accountChanged();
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
  const confirmed = (d: AppState) => {
    if (governingEnrollment(d, learnerId)?.status !== "confirmed") {
      throw new ApiError("forbidden", "This learner’s enrollment isn’t confirmed yet.");
    }
  };
  if (knownAuthMode() === "demo") await mutate(confirmed);
  else confirmed(getState());
  await endServerSession("handoff", learnerId);
  accountChanged();
  setSession({ role: "student", learnerId });
  return learnerId;
}

/** Ends the server session first; the browser session is cleared only once the server confirms. */
export async function signOut() {
  await endServerSession("sign_out");
  accountChanged();
  setSession(null);
}

/* ============================== Family ============================== */

export function saveEnrollmentLearner(familyId: string, input: LearnerStepInput, enrollmentId?: string) {
  return run("saveEnrollmentLearner", [familyId, input, enrollmentId], { key: `enroll-learner:${enrollmentId ?? "new"}` });
}

export function saveEnrollmentCohort(enrollmentId: string, cohortId: string) {
  return run("saveEnrollmentCohort", [enrollmentId, cohortId]);
}

export function submitEnrollment(enrollmentId: string) {
  return run("submitEnrollment", [enrollmentId], { key: `enroll-submit:${enrollmentId}` });
}

export function discardEnrollmentDraft(enrollmentId: string) {
  return run("discardEnrollmentDraft", [enrollmentId]);
}

export function updateLearnerProfile(learnerId: string, displayName: string, ageBand: AgeBand) {
  return run("updateLearnerProfile", [learnerId, displayName, ageBand]);
}

export function updateAdultName(familyId: string, name: string) {
  return run("updateAdultName", [familyId, name]);
}

/* ============================== Teacher ============================== */

export function confirmEnrollment(enrollmentId: string) {
  return run("confirmEnrollment", [enrollmentId], { key: `confirm:${enrollmentId}` });
}

export function requestCorrection(enrollmentId: string, reason: string) {
  return run("requestCorrection", [enrollmentId, reason]);
}

export function setLessonSession(lessonId: string, session: SessionState, newSlot?: { date: string; time: string }) {
  return run("setLessonSession", [lessonId, session, newSlot]);
}

export function saveLesson(lesson: Lesson, opts: { expectedUpdatedAt?: string } = {}) {
  return run("saveLesson", [lesson, opts], { key: `lesson:${lesson.id}` });
}

export function setLessonPublished(lessonId: string, published: boolean) {
  return run("setLessonPublished", [lessonId, published]);
}

export function savePracticeQuestions(practiceId: string, lessonId: string, title: string, questions: PracticeQuestion[]) {
  return run("savePracticeQuestions", [practiceId, lessonId, title, questions]);
}

export function saveStory(story: Story) {
  return run("saveStory", [story], { key: `story:${story.id}` });
}

export function newId(prefix: string) {
  return rid(prefix);
}

/** Marks the attempt and records the homework mark. A later attempt's mark replaces the earlier one for the same assignment. */
export function sendFeedback(attemptId: string, nextStep: string, revisionAllowed: boolean, reviewer: string, result: { score: number; outOf: number }) {
  return run("sendFeedback", [attemptId, nextStep, revisionAllowed, reviewer, result], { key: `feedback:${attemptId}` });
}

/** Teacher-entered mark (recitation, participation, oral checks). Saving again with the same id edits it. */
export function saveMark(input: MarkInput, gradedBy: string) {
  return run("saveMark", [input, gradedBy], { key: `mark:${input.id ?? input.learnerId + input.title}` });
}

export function deleteMark(markId: string) {
  return run("deleteMark", [markId]);
}

/** Publishes (or re-publishes) the weekly report for one learner. */
export function publishReport(input: Omit<ReportCard, "id" | "publishedAt">) {
  return run("publishReport", [input], { key: `report:${input.learnerId}:${input.week}` });
}

/** Sets the Google Meet link for a class, or for every upcoming class of that track in the cohort. */
export function setLessonMeetLink(lessonId: string, raw: string, applyToTrack: boolean) {
  return run("setLessonMeetLink", [lessonId, raw, applyToTrack]);
}

/** Records that a learner pressed Join class. Local-only so the new tab opens without waiting. */
export function recordJoin(lessonId: string, learnerId: string) {
  runNow("recordJoin", [lessonId, learnerId]);
}

/** Saves the register for one class. Every learner on the roster needs a status. */
export function saveRegister(lessonId: string, lines: RegisterLine[], takenBy: string) {
  return run("saveRegister", [lessonId, lines, takenBy], { key: `register:${lessonId}` });
}

export function saveAssignment(lessonId: string, input: AssignmentInput) {
  return run("saveAssignment", [lessonId, input], { key: `assignment:${lessonId}` });
}

/* ============================== Messages ============================== */

export interface SendMessageInput extends MessageInput {
  files: File[];
}

/** Sends a message (and any files) about one enrollment, creating the conversation on first use. */
export async function sendMessage(input: SendMessageInput) {
  const { files, ...message } = input;
  checkMessage(message, files.length);
  const assets = files.length ? await storeFiles(files, input.authorName, () => rid("as")) : [];
  try {
    return await run("postMessage", [message, assets], { delay: 380 });
  } catch (e) {
    await Promise.all(assets.map((x) => deleteBlob(x.id).catch(() => undefined)));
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
  runNow("markThreadRead", [threadId, who]);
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

/** Local, unconfirmed selection (saved so a refresh restores it). */
export function setPracticeSelection(learnerId: string, practiceId: string, qid: string, patch: Partial<Pick<AnswerState, "selected" | "sequence">>) {
  runNow("setPracticeSelection", [learnerId, practiceId, qid, patch]);
}

export function showHint(learnerId: string, practiceId: string, qid: string, visible: boolean) {
  runNow("showHint", [learnerId, practiceId, qid, visible]);
}

export function recordReplay(learnerId: string, practiceId: string, qid: string) {
  runNow("recordReplay", [learnerId, practiceId, qid]);
}

/** Confirmed check: persists the attempt and updates vocabulary metrics once confirmed. */
export function checkPracticeAnswer(learnerId: string, practiceId: string, q: PracticeQuestion, title: string) {
  return run("checkPracticeAnswer", [learnerId, practiceId, q, title], { key: `check:${learnerId}:${practiceId}:${q.id}` });
}

export function retryQuestion(learnerId: string, practiceId: string, qid: string) {
  runNow("retryQuestion", [learnerId, practiceId, qid]);
}

export function goToQuestion(learnerId: string, practiceId: string, index: number, total: number) {
  return run("goToQuestion", [learnerId, practiceId, index, total], { delay: 150 });
}

/** Start a fresh recall round; vocabulary metrics are kept (each item counted once per metric). */
export function restartPractice(learnerId: string, practiceId: string) {
  runNow("restartPractice", [learnerId, practiceId]);
}

export function setLessonComplete(learnerId: string, lessonId: string, done: boolean) {
  return run("setLessonComplete", [learnerId, lessonId, done]);
}

export function saveAssignmentDraft(learnerId: string, assignmentId: string, text: string, recording?: Attempt["recording"]) {
  return run("saveAssignmentDraft", [learnerId, assignmentId, text, recording], { delay: 250 });
}

export function submitAttempt(learnerId: string, assignmentId: string, payload: { text: string; recording?: Attempt["recording"] }, clientKey: string) {
  return run("submitAttempt", [learnerId, assignmentId, payload, clientKey], { key: `submit:${clientKey}` });
}

export function markFeedbackSeen(attemptId: string) {
  const a = getState().attempts.find((x) => x.id === attemptId);
  if (!a || a.feedbackSeen || a.status !== "reviewed") return;
  runNow("markFeedbackSeen", [attemptId]);
}

export function markStoryRead(learnerId: string, storyId: string) {
  return run("markStoryRead", [learnerId, storyId], { key: `read:${learnerId}:${storyId}` });
}
