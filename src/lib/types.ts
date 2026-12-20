export type Track = "arabic" | "quran";
export type AgeBand = "8-9" | "10-12";
export const AGE_BANDS: { value: AgeBand; label: string }[] = [
  { value: "8-9", label: "8–9 years" },
  { value: "10-12", label: "10–12 years" },
];

export interface Family {
  id: string;
  adultName: string;
  email: string;
  createdAt: string;
}

export interface Learner {
  id: string;
  familyId: string;
  displayName: string;
  ageBand: AgeBand;
}

export interface Cohort {
  id: string;
  name: string;
  schedule: string;
  startDate: string;
  endDate: string;
  capacity: number;
  seatsTaken: number;
  status: "open" | "full" | "closed";
  feeCents: number;
  currency: string;
  accessPeriod: string;
}

export type EnrollmentStatus = "draft" | "pending" | "confirmed" | "needs_action" | "cancelled";

export interface Enrollment {
  id: string;
  reference: string;
  familyId: string;
  learnerId: string;
  cohortId: string | null;
  status: EnrollmentStatus;
  draftStep: 1 | 2 | 3;
  amountCents: number;
  currency: string;
  accessNote: string;
  createdAt: string;
  submittedAt?: string;
  confirmedAt?: string;
  paymentDeadline?: string;
  issue?: string;
  history: { at: string; label: string }[];
}

export interface ClassroomCode {
  code: string;
  learnerId: string;
  issuedAt: string;
  expiresAt: string;
  used: boolean;
}

export type SessionState = "scheduled" | "open" | "completed" | "cancelled" | "rescheduled";

export interface Material {
  id: string;
  label: string;
  kind: "text" | "file";
  fileType?: string;
  sizeKb?: number;
  body?: string[];
}

export interface Lesson {
  id: string;
  track: Track;
  cohortId: string;
  week: number;
  title: string;
  objective: string;
  date: string;
  time: string;
  durationMin: number;
  meetingUrl: string;
  status: "draft" | "published";
  session: SessionState;
  rescheduledFrom?: { date: string; time: string };
  recap: string;
  materials: Material[];
  activity: string;
  replay: "none" | "unavailable";
  practiceId?: string;
  assignmentId?: string;
  updatedAt: string;
  publishedAt?: string;
}

export type PictureId = "book" | "pencil" | "door" | "house" | "sun" | "moon" | "cat" | "apple" | "tree" | "water";

export interface PracticeOption {
  id: string;
  label: string; // accessible English name
  arabic?: string;
  translit?: string;
  picture?: PictureId;
}

export interface PracticeQuestion {
  id: string;
  type: "listen_match" | "picture_word" | "phrase_builder";
  vocabId: string;
  prompt: string;
  arabic: string;
  translit: string;
  meaning: string;
  picture?: PictureId;
  options: PracticeOption[];
  correct: string[]; // one id, or an ordered sequence for phrase_builder
  hint: string;
}

export interface Practice {
  id: string;
  lessonId: string;
  title: string;
  questions: PracticeQuestion[];
}

export interface Assignment {
  id: string;
  lessonId: string;
  track: Track;
  title: string;
  instructions: string;
  example?: string;
  responseType: "text" | "recording";
  dueDate?: string;
  /** Defaults to the lesson date. Reading tasks can open before their class. */
  availableFrom?: string;
  lateAllowed: boolean;
  maxChars: number;
}

export interface Feedback {
  nextStep: string;
  revisionAllowed: boolean;
  reviewedAt: string;
  reviewer: string;
}

export interface Attempt {
  id: string;
  assignmentId: string;
  learnerId: string;
  number: number;
  text: string;
  recording?: { name: string; source: "recorded" | "uploaded" | "in_class"; sizeKb?: number };
  submittedAt: string;
  status: "submitted" | "reviewed";
  feedback?: Feedback;
  feedbackSeen: boolean;
}

export interface AssignmentDraft {
  text: string;
  savedAt: string;
}

export type StoryStatus = "draft" | "reviewed" | "scheduled";

export interface Story {
  id: string;
  slug: string;
  title: string;
  series?: { id: string; name: string; part: number };
  cohortId: string;
  date?: string;
  status: StoryStatus;
  paragraphs: string[];
  keyWords: { ar: string; en: string }[];
  question: string;
  reference: string;
  narration: { kind: "speech" } | { kind: "file"; src: string } | null;
  updatedAt: string;
}

export interface AnswerState {
  selected?: string;
  sequence?: string[];
  status: "unanswered" | "incorrect" | "correct";
  tries: number;
  hintShown: boolean;
  hintUsed: boolean;
  replays: number;
  independent?: boolean;
}

export interface PracticeProgress {
  currentIndex: number;
  answers: Record<string, AnswerState>;
  completed: boolean;
  startedAt: string;
  updatedAt: string;
}

export interface VocabRecord {
  practised: true;
  independent: boolean;
  hintAssisted: boolean;
  updatedAt: string;
}

export interface LearnerProgress {
  vocab: Record<string, VocabRecord>;
  lessonsComplete: string[];
  storiesRead: Record<string, string>;
  practice: Record<string, PracticeProgress>;
  lastActivity?: { title: string; href: string; at: string };
}

export interface ReadingCheck {
  learnerId: string;
  date: string;
  level: string; // private to instructor
  nextStep: string;
}

/* ---------------- Assessment ---------------- */

/** What a mark was awarded for. Category weights live in `lib/grades.ts`. */
export type AssessmentKind = "homework" | "quiz" | "recitation" | "participation";

export interface Mark {
  id: string;
  learnerId: string;
  track: Track;
  kind: AssessmentKind;
  title: string;
  week: number;
  /** Cohort-local YYYY-MM-DD the work was done or assessed. */
  date: string;
  score: number;
  outOf: number;
  comment?: string;
  source?: { attemptId?: string; practiceId?: string; lessonId?: string };
  /** Teacher name, or "Marked automatically" for practice quizzes. */
  gradedBy: string;
  gradedAt: string;
}

/** A weekly report the teacher publishes to the learner and family. Numbers are derived from marks up to `week`. */
export interface ReportCard {
  id: string;
  learnerId: string;
  cohortId: string;
  week: number;
  publishedAt: string;
  teacher: string;
  comments: { arabic: string; quran: string; overall: string };
}

/** Recorded when a learner presses Join class (used for the teacher's attendance view). */
export interface ClassJoin {
  lessonId: string;
  learnerId: string;
  at: string;
}

export type AttendanceStatus = "present" | "late" | "absent" | "excused";

/** One line of a class register, taken (or confirmed) by the teacher. */
export interface AttendanceRecord {
  lessonId: string;
  learnerId: string;
  status: AttendanceStatus;
  minutesLate?: number;
  note?: string;
  takenBy: string;
  takenAt: string;
}

/** File metadata. The bytes live outside app state (browser storage here, private object storage in production). */
export interface Asset {
  remote?: boolean;
  id: string;
  name: string;
  mediaType: string;
  byteCount: number;
  uploadedBy: string;
  uploadedAt: string;
  /** Static file shipped with the seeded data, used instead of stored bytes. */
  seedUrl?: string;
}

/** One private conversation between a family and the teacher about one enrollment. */
export interface ChatThread {
  id: string;
  enrollmentId: string;
  familyId: string;
  createdAt: string;
  lastMessageAt: string;
  familyReadAt?: string;
  teacherReadAt?: string;
}

/**
 * message: text and/or files. bank_request: a family asks for transfer details.
 * bank_details: the teacher shares the current transfer details (resolved when read).
 * payment_proof: a family message with at least one screenshot or receipt.
 */
export type ChatMessageKind = "message" | "bank_request" | "bank_details" | "payment_proof";

export interface ChatMessage {
  id: string;
  threadId: string;
  kind: ChatMessageKind;
  author: "family" | "teacher";
  authorName: string;
  body: string;
  attachments: Asset[];
  sentAt: string;
}

/** A material uploaded once and shared with whole cohorts and/or individual classes. */
export interface Resource {
  id: string;
  title: string;
  description?: string;
  track?: Track;
  files: Asset[];
  cohortIds: string[];
  lessonIds: string[];
  uploadedBy: string;
  uploadedAt: string;
  updatedAt: string;
}

export interface MagicLink {
  token: string;
  role: "teacher" | "family";
  email: string;
  createdAt: string;
  used: boolean;
}

export interface AppState {
  version: number;
  seededOn: string;
  families: Family[];
  learners: Learner[];
  cohorts: Cohort[];
  enrollments: Enrollment[];
  codes: ClassroomCode[];
  lessons: Lesson[];
  practices: Practice[];
  assignments: Assignment[];
  attempts: Attempt[];
  drafts: Record<string, AssignmentDraft>;
  stories: Story[];
  progress: Record<string, LearnerProgress>;
  readingChecks: ReadingCheck[];
  marks: Mark[];
  reports: ReportCard[];
  joins: ClassJoin[];
  attendance: AttendanceRecord[];
  threads: ChatThread[];
  messages: ChatMessage[];
  resources: Resource[];
  magicLinks: MagicLink[];
  codeAttempts: { at: string }[];
  demo: { failNext: boolean };
}

export type Session =
  | { role: "teacher"; email: string; name: string }
  | { role: "family"; familyId: string }
  | { role: "student"; learnerId: string };
