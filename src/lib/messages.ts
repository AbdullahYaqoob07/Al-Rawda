import type { AppState, ChatMessage, ChatThread, Enrollment } from "./types";

/** Enrollment statuses that keep a conversation open. Drafts and cancelled enrollments have none. */
export const CHAT_STATUSES = ["pending", "needs_action", "confirmed"] as const;

export function canChat(e: Pick<Enrollment, "status">) {
  return (CHAT_STATUSES as readonly string[]).includes(e.status);
}

export function threadFor(s: AppState, enrollmentId: string): ChatThread | undefined {
  return s.threads.find((t) => t.enrollmentId === enrollmentId);
}

export function threadMessages(s: AppState, threadId: string | undefined): ChatMessage[] {
  if (!threadId) return [];
  return s.messages.filter((m) => m.threadId === threadId).sort((a, b) => a.sentAt.localeCompare(b.sentAt));
}

/** Messages from the other side that arrived after this side last read the conversation. */
export function unreadCount(s: AppState, t: ChatThread | undefined, who: "family" | "teacher") {
  if (!t) return 0;
  const seen = (who === "family" ? t.familyReadAt : t.teacherReadAt) ?? "";
  return s.messages.filter((m) => m.threadId === t.id && m.author !== who && m.sentAt > seen).length;
}

export interface Conversation {
  enrollment: Enrollment;
  thread?: ChatThread;
  learnerName: string;
  familyName: string;
  last?: ChatMessage;
  unread: number;
}

function conversation(s: AppState, e: Enrollment, who: "family" | "teacher"): Conversation {
  const thread = threadFor(s, e.id);
  const msgs = threadMessages(s, thread?.id);
  return {
    enrollment: e,
    thread,
    learnerName: s.learners.find((l) => l.id === e.learnerId)?.displayName ?? "Student",
    familyName: s.families.find((f) => f.id === e.familyId)?.adultName || "Parent or guardian",
    last: msgs.at(-1),
    unread: unreadCount(s, thread, who),
  };
}

/** Most recent first; conversations with no messages yet follow, by learner name. */
function byActivity(a: Conversation, b: Conversation) {
  if (a.last && b.last) return b.last.sentAt.localeCompare(a.last.sentAt);
  if (a.last || b.last) return a.last ? -1 : 1;
  return a.learnerName.localeCompare(b.learnerName);
}

export function familyConversations(s: AppState, familyId: string): Conversation[] {
  return s.enrollments.filter((e) => e.familyId === familyId && canChat(e)).map((e) => conversation(s, e, "family")).sort(byActivity);
}

export function teacherConversations(s: AppState): Conversation[] {
  return s.enrollments.filter((e) => canChat(e)).map((e) => conversation(s, e, "teacher")).sort(byActivity);
}

export function familyUnread(s: AppState, familyId: string) {
  return s.threads.filter((t) => t.familyId === familyId).reduce((n, t) => n + unreadCount(s, t, "family"), 0);
}

export function teacherUnread(s: AppState) {
  return s.threads.reduce((n, t) => n + unreadCount(s, t, "teacher"), 0);
}

/** One-line preview for an inbox row. */
export function previewOf(m: ChatMessage | undefined, translate: (key: string, values?: Record<string, unknown>) => string) {
  if (!m) return translate("No messages yet");
  if (m.kind === "bank_request") return translate("Asked for bank details");
  if (m.kind === "bank_details") return translate("Shared the bank transfer details");
  if (m.body) return m.body;
  const n = m.attachments.length;
  if (m.kind === "payment_proof") return translate(n === 1 ? "Sent payment proof (1 file)" : "Sent payment proof ({{number}} files)", { number: n });
  return translate(n === 1 ? "Sent 1 file" : "Sent {{number}} files", { number: n });
}
