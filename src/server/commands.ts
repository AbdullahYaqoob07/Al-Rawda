import { z } from "zod";
import { ApiError } from "@/lib/api-error";
import * as commands from "@/lib/commands";
import { cohortToday, isValidYmd } from "@/lib/dates";
import { assignmentOpen, governingEnrollment } from "@/lib/selectors";
import type { AppState, Asset } from "@/lib/types";
import type { Account } from "./auth";

/**
 * Who may run each command, the shape of its arguments, and which of them come from the session instead of
 * the request (names, family and learner ids are never taken from the browser).
 */
export type CommandName = keyof typeof commands;
type Role = "teacher" | "family" | "student";
interface Context {
  d: AppState; // rows this account loaded
  visible: AppState; // the part it may see
  user: Account;
  files: (list: Asset[], audio: boolean) => Promise<Asset[]>;
}
interface Rule {
  role: Role | "adult";
  args: z.ZodType<unknown[]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  run: (c: Context, a: any) => unknown;
}

const id = z.string().min(1).max(120);
const line = z.string().trim().min(1).max(200);
const text = z.string().max(20_000);
const ymd = z.string().refine(isValidYmd);
const time = z.string().regex(/^\d{2}:\d{2}$/);
const track = z.enum(["arabic", "quran"]);
const ageBand = z.enum(["8-9", "10-12"]);
const score = z.number().finite().min(0).max(10_000);
const week = z.number().int().min(1).max(60);
const asset = z.object({ id: z.uuid() });
const recording = z.object({
  name: z.string().max(200),
  source: z.enum(["recorded", "uploaded", "in_class"]),
  sizeKb: z.number().nonnegative().optional(),
  file: asset.optional(),
});
const slot = z.object({ date: ymd, time });

const lesson = z.object({
  id,
  track,
  cohortId: id,
  week,
  title: line,
  objective: text,
  date: ymd,
  time,
  durationMin: z.number().int().min(1).max(600),
  meetingUrl: z.string().max(500).refine((v) => !v || commands.normalizeMeetLink(v) !== null),
  status: z.enum(["draft", "published"]),
  session: z.enum(["scheduled", "open", "completed", "cancelled", "rescheduled"]),
  rescheduledFrom: slot.optional(),
  recap: text,
  materials: z
    .array(
      z.object({
        id,
        label: z.string().max(200),
        kind: z.enum(["text", "file"]),
        fileType: z.string().max(40).optional(),
        sizeKb: z.number().optional(),
        body: z.array(text).max(50).optional(),
      }),
    )
    .max(50),
  activity: text,
  replay: z.enum(["none", "unavailable"]),
  practiceId: id.optional(),
  assignmentId: id.optional(),
  updatedAt: z.string().max(40),
  publishedAt: z.string().max(40).optional(),
});

const picture = z.enum(["book", "pencil", "door", "house", "sun", "moon", "cat", "apple", "tree", "water"]);
const question = z.object({
  id,
  type: z.enum(["listen_match", "picture_word", "phrase_builder"]),
  vocabId: id,
  prompt: z.string().max(500),
  arabic: z.string().max(500),
  translit: z.string().max(500),
  meaning: z.string().max(500),
  picture: picture.optional(),
  options: z
    .array(
      z.object({
        id,
        label: z.string().max(200),
        arabic: z.string().max(200).optional(),
        translit: z.string().max(200).optional(),
        picture: picture.optional(),
      }),
    )
    .max(12),
  correct: z.array(id).min(1).max(12),
  hint: z.string().max(500),
});

const story = z.object({
  id,
  slug: z.string().regex(/^[a-z0-9-]{1,160}$/),
  title: line,
  series: z.object({ id, name: z.string().max(200), part: z.number().int().min(1) }).optional(),
  cohortId: id,
  date: ymd.optional(),
  status: z.enum(["draft", "reviewed", "scheduled"]),
  paragraphs: z.array(text).max(100),
  keyWords: z.array(z.object({ ar: z.string().max(200), en: z.string().max(200) })).max(50),
  question: z.string().max(1000),
  reference: z.string().max(500),
  narration: z.union([z.object({ kind: z.literal("speech") }), z.object({ kind: z.literal("file"), src: z.string().max(500) })]).nullable(),
  updatedAt: z.string().max(40),
});

const need = (ok: unknown, message = "This isn’t available. Refresh and try again.") => {
  if (!ok) throw new ApiError("forbidden", message);
};
const hasCohort = (c: Context, cohortId: string) => need(c.d.cohorts.some((x) => x.id === cohortId), "This group no longer exists.");
const hasLearner = (c: Context, learnerId: string) => need(c.d.learners.some((x) => x.id === learnerId), "Learner not found.");
const practice = (c: Context, practiceId: string) => {
  const p = c.visible.practices.find((x) => x.id === practiceId);
  need(p);
  return p!;
};
const question_ = (c: Context, practiceId: string, qid: string) => {
  const q = practice(c, practiceId).questions.find((x) => x.id === qid);
  need(q);
  return q!;
};
const openAssignment = (c: Context, assignmentId: string) => {
  const cohortId = governingEnrollment(c.d, c.user.learner!)?.cohortId;
  need(cohortId && c.visible.assignments.some((a) => a.id === assignmentId) && assignmentOpen(c.visible, assignmentId, cohortId, cohortToday()));
};
async function ownRecording(c: Context, r: z.infer<typeof recording> | undefined) {
  if (!r) return undefined;
  const [file] = r.file ? await c.files([r.file as Asset], true) : [];
  return { ...r, file };
}

const child = (args: z.ZodType[], run: Rule["run"]): Rule => ({ role: "student", args: z.tuple([id, ...args] as [z.ZodType, ...z.ZodType[]]), run });
const teacher = (args: [z.ZodType, ...z.ZodType[]], run: Rule["run"]): Rule => ({ role: "teacher", args: z.tuple(args), run });
const family = (args: [z.ZodType, ...z.ZodType[]], run: Rule["run"]): Rule => ({ role: "family", args: z.tuple(args), run });

export const RULES: Partial<Record<CommandName, Rule>> = {
  /* Family: `d` holds only this family's rows, so an id from another family is simply not found. */
  saveEnrollmentLearner: family(
    [id, z.object({ learnerId: id.optional(), displayName: line.max(60), ageBand, accessNote: z.string().max(1000).optional() }), id.optional()],
    (c, [, input, enrollmentId]) => {
      if (!input.learnerId && c.d.learners.length >= 12) throw new ApiError("invalid", "You can add up to 12 learners.");
      return commands.saveEnrollmentLearner(c.d, c.user.id, input, enrollmentId);
    },
  ),
  saveEnrollmentCohort: family([id, id], (c, [e, cohort]) => commands.saveEnrollmentCohort(c.d, e, cohort)),
  submitEnrollment: family([id], (c, [e]) => commands.submitEnrollment(c.d, e)),
  discardEnrollmentDraft: family([id], (c, [e]) => commands.discardEnrollmentDraft(c.d, e)),
  updateLearnerProfile: family([id, line.max(60), ageBand], (c, [l, name, age]) => commands.updateLearnerProfile(c.d, l, name, age)),
  updateAdultName: family([id, line.max(100)], (c, [, name]) => commands.updateAdultName(c.d, c.user.id, name)),

  /* Teacher */
  confirmEnrollment: teacher([id], (c, [e]) => commands.confirmEnrollment(c.d, e)),
  requestCorrection: teacher([id, line.max(1000)], (c, [e, reason]) => commands.requestCorrection(c.d, e, reason)),
  setLessonSession: teacher([id, lesson.shape.session, slot.optional()], (c, [l, s, next]) => commands.setLessonSession(c.d, l, s, next)),
  saveLesson: teacher([lesson, z.object({ expectedUpdatedAt: z.string().optional() })], (c, [l, opts]) => {
    hasCohort(c, l.cohortId);
    return commands.saveLesson(c.d, l, opts);
  }),
  setLessonPublished: teacher([id, z.boolean()], (c, [l, on]) => commands.setLessonPublished(c.d, l, on)),
  savePracticeQuestions: teacher([id, id, line, z.array(question).max(60)], (c, [p, l, title, questions]) => {
    need(c.d.lessons.some((x) => x.id === l), "Lesson not found.");
    return commands.savePracticeQuestions(c.d, p, l, title, questions);
  }),
  saveAssignment: teacher(
    [id, z.object({ title: line, instructions: z.string().max(5000), responseType: z.enum(["text", "recording"]), dueDate: z.string().max(10).optional() })],
    (c, [l, input]) => commands.saveAssignment(c.d, l, input),
  ),
  saveStory: teacher([story], (c, [s]) => {
    hasCohort(c, s.cohortId);
    return commands.saveStory(c.d, s);
  }),
  sendFeedback: teacher([id, z.string().max(5000), z.boolean(), z.string(), z.object({ score, outOf: score.positive() })], (c, [a, next, again, , result]) =>
    commands.sendFeedback(c.d, a, next, again, c.user.name, result),
  ),
  saveMark: teacher(
    [
      z.object({
        id: id.optional(),
        learnerId: id,
        track,
        kind: z.enum(["homework", "quiz", "recitation", "participation"]),
        title: line,
        week,
        date: ymd,
        score,
        outOf: score,
        comment: z.string().max(5000).optional(),
        lessonId: id.optional(),
      }),
      z.string(),
    ],
    (c, [input]) => {
      hasLearner(c, input.learnerId);
      return commands.saveMark(c.d, input, c.user.name);
    },
  ),
  deleteMark: teacher([id], (c, [m]) => commands.deleteMark(c.d, m)),
  publishReport: teacher(
    [z.object({ learnerId: id, cohortId: id, week, teacher: z.string(), comments: z.object({ arabic: text, quran: text, overall: text }) })],
    (c, [input]) => {
      hasLearner(c, input.learnerId);
      hasCohort(c, input.cohortId);
      return commands.publishReport(c.d, { ...input, teacher: c.user.name });
    },
  ),
  setLessonMeetLink: teacher([id, z.string().max(500), z.boolean()], (c, [l, url, all]) => commands.setLessonMeetLink(c.d, l, url, all)),
  saveRegister: teacher(
    [
      id,
      z.array(z.object({ learnerId: id, status: z.enum(["present", "late", "absent", "excused"]), minutesLate: z.number().int().optional(), note: z.string().max(500).optional() })).max(200),
      z.string(),
    ],
    (c, [l, lines]) => {
      for (const x of lines) hasLearner(c, x.learnerId);
      return commands.saveRegister(c.d, l, lines, c.user.name);
    },
  ),

  /* Both sides of a conversation */
  postMessage: {
    role: "adult",
    args: z.tuple([
      z.object({ enrollmentId: id, kind: z.enum(["message", "bank_request", "bank_details", "payment_proof"]).optional(), body: z.string().max(5000) }),
      z.array(asset).max(6),
    ]),
    run: async (c, [input, attachments]) => {
      const files = await c.files(attachments, false);
      const adult = c.user.role === "teacher" ? c.user.name : (c.d.families.find((f) => f.id === c.user.id)?.adultName ?? c.user.name);
      return commands.postMessage(c.d, { ...input, author: c.user.role, authorName: adult }, files);
    },
  },
  markThreadRead: { role: "adult", args: z.tuple([id, z.string()]), run: (c, [t]) => commands.markThreadRead(c.d, t, c.user.role) },

  /* Student: the learner is always the one in the session. */
  recordJoin: {
    role: "student",
    args: z.tuple([id, id]),
    run: (c, [l]) => {
      need(c.visible.lessons.some((x) => x.id === l));
      commands.recordJoin(c.d, l, c.user.learner!);
    },
  },
  setPracticeSelection: child([id, id, z.object({ selected: id.optional(), sequence: z.array(id).max(12).optional() })], (c, [, p, q, patch]) => {
    question_(c, p, q);
    commands.setPracticeSelection(c.d, c.user.learner!, p, q, patch);
  }),
  showHint: child([id, id, z.boolean()], (c, [, p, q, on]) => {
    question_(c, p, q);
    commands.showHint(c.d, c.user.learner!, p, q, on);
  }),
  recordReplay: child([id, id], (c, [, p, q]) => {
    question_(c, p, q);
    commands.recordReplay(c.d, c.user.learner!, p, q);
  }),
  checkPracticeAnswer: child([id, z.object({ id }), z.string()], (c, [, p, q]) =>
    commands.checkPracticeAnswer(c.d, c.user.learner!, p, question_(c, p, q.id), practice(c, p).title),
  ),
  retryQuestion: child([id, id], (c, [, p, q]) => {
    question_(c, p, q);
    commands.retryQuestion(c.d, c.user.learner!, p, q);
  }),
  goToQuestion: child([id, z.number().int().min(0).max(100), z.number()], (c, [, p, index]) =>
    commands.goToQuestion(c.d, c.user.learner!, p, index, practice(c, p).questions.length),
  ),
  restartPractice: child([id], (c, [, p]) => {
    practice(c, p);
    commands.restartPractice(c.d, c.user.learner!, p);
  }),
  setLessonComplete: child([id, z.boolean()], (c, [, l, done]) => {
    need(c.visible.lessons.some((x) => x.id === l));
    commands.setLessonComplete(c.d, c.user.learner!, l, done);
  }),
  saveAssignmentDraft: child([id, z.string().max(20_000), recording.nullish()], async (c, [, a, value, r]) => {
    openAssignment(c, a);
    commands.saveAssignmentDraft(c.d, c.user.learner!, a, value, await ownRecording(c, r ?? undefined));
  }),
  submitAttempt: child([id, z.object({ text: z.string().max(20_000), recording: recording.nullish() }), id], async (c, [, a, payload, key]) => {
    openAssignment(c, a);
    return commands.submitAttempt(c.d, c.user.learner!, a, { text: payload.text, recording: await ownRecording(c, payload.recording ?? undefined) }, key);
  }),
  markFeedbackSeen: {
    role: "student",
    args: z.tuple([id]),
    run: (c, [a]) => {
      need(c.visible.attempts.some((x) => x.id === a));
      commands.markFeedbackSeen(c.d, a);
    },
  },
  markStoryRead: child([id], (c, [, s]) => {
    need(c.visible.stories.some((x) => x.id === s));
    commands.markStoryRead(c.d, c.user.learner!, s);
  }),
};

export function allowed(rule: Rule, user: Account) {
  if (user.role === "teacher") return rule.role === "teacher" || rule.role === "adult";
  if (user.learner) return rule.role === "student";
  return rule.role === "family" || rule.role === "adult";
}
