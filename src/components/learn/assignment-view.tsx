"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, MessageSquareText } from "@/components/ui/icons";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { FocusHeader } from "@/components/shell/workspace-shell";
import { ArabicAware } from "@/components/learn/lesson-view";
import { RecordingInput, type RecordingValue } from "@/components/learn/recording-input";
import { GradeBadge } from "@/components/grades/grade-ui";
import { LeaveGuard } from "@/components/shared/leave-guard";
import { markFeedbackSeen, saveAssignmentDraft, submitAttempt } from "@/lib/actions";
import { formatDateTime, formatYmd } from "@/lib/dates";
import { attemptsFor } from "@/lib/selectors";
import { ApiError } from "@/lib/store";
import type { AppState, Assignment, Attempt, Lesson } from "@/lib/types";
import { cn } from "@/lib/utils";

type SaveStatus = "idle" | "saving" | "saved" | "error";

export function AssignmentView({ state, assignment, lesson, learnerId, today }: { state: AppState; assignment: Assignment; lesson: Lesson; learnerId: string; today: string }) {
  const { t: translate } = useTranslation();
  const router = useRouter();
  const attempts = attemptsFor(state, learnerId, assignment.id);
  const last = attempts[attempts.length - 1];
  const draft = state.drafts[`${learnerId}:${assignment.id}`];
  const [revising, setRevising] = React.useState(false);
  const canEdit = !last || (revising && last.status === "reviewed" && !!last.feedback?.revisionAllowed);
  const overdue = !!assignment.dueDate && assignment.dueDate < today;
  const closed = overdue && !assignment.lateAllowed;

  const [text, setText] = React.useState(draft?.text ?? "");
  const [savedText, setSavedText] = React.useState(draft?.text ?? "");
  const [recording, setRecording] = React.useState<RecordingValue | null>(draft?.recording ?? null);
  const [savedRecording, setSavedRecording] = React.useState<RecordingValue | null>(recording);
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>(draft ? "saved" : "idle");
  const [error, setError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [previewing, setPreviewing] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const clientKey = React.useRef<string>("");
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  const statusHeading = React.useRef<HTMLHeadingElement>(null);
  const backHref = `/learn/lessons/${lesson.id}?from=${lesson.track}#assignment`;
  const dirty = canEdit && (text !== savedText || recording !== savedRecording);
  const mark = last ? state.marks.find((m) => m.source?.attemptId === last.id) : undefined;

  // Quiet autosave: draft saving never submits an attempt.
  React.useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(async () => {
      setSaveStatus("saving");
      try {
        await saveAssignmentDraft(learnerId, assignment.id, text, recording ?? undefined);
        setSavedText(text);
        setSavedRecording(recording);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    }, 900);
    return () => clearTimeout(t);
  }, [dirty, text, recording, learnerId, assignment.id]);

  // Opening reviewed feedback clears the "Feedback ready" badge; the entry stays in Progress.
  React.useEffect(() => {
    if (last?.status === "reviewed" && !last.feedbackSeen) {
      markFeedbackSeen(last.id);
      if (window.location.hash === "#feedback") document.getElementById("feedback-h")?.focus();
    }
  }, [last]);

  function validate(): string | null {
    const trimmed = text.trim();
    if (trimmed.length > assignment.maxChars) return `Keep your answer to ${assignment.maxChars} characters or fewer.`;
    if (assignment.responseType === "text" && trimmed.length < 3) return "Write your sentences before sending.";
    if (assignment.responseType === "recording" && !recording && trimmed.length < 3) return "Add a recording, choose to read in class, or write a short note.";
    return null;
  }

  function openPreview() {
    const v = validate();
    setError(v);
    if (v) {
      textRef.current?.focus();
      return;
    }
    clientKey.current = clientKey.current || `att-${learnerId}-${assignment.id}-${Date.now().toString(36)}`;
    setPreviewing(true);
  }

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitAttempt(learnerId, assignment.id, { text, recording: recording ?? undefined }, clientKey.current);
      setPreviewing(false);
      setRevising(false);
      setRecording(null);
      setSavedRecording(null);
      setText("");
      setSavedText("");
      clientKey.current = "";
      requestAnimationFrame(() => statusHeading.current?.focus());
    } catch (e) {
      setSubmitError(e instanceof ApiError && e.code === "conflict" ? translate(e.message) : translate("Your work hasn’t been sent. Try again."));
    } finally {
      setSubmitting(false);
    }
  }

  async function saveAndExit() {
    if (dirty) {
      setSaveStatus("saving");
      try {
        await saveAssignmentDraft(learnerId, assignment.id, text, recording ?? undefined);
        setSavedText(text);
        setSavedRecording(recording);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
        return;
      }
    }
    router.push(backHref);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <FocusHeader
        back={
          <Link href={backHref} className={cn(buttonVariants({ variant: "ghost" }), "min-h-12 -ms-2 px-3 text-[16px]")}>
            {translate("← Back to lesson")}
          </Link>
        }
        title={assignment.title}
        right={
          canEdit && !previewing ? (
            <Button variant="secondary" onClick={saveAndExit} className="min-h-12">
              {translate("Save and exit")}
            </Button>
          ) : null
        }
      />
      <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 sm:px-6 lg:py-10">
        <div className="mx-auto flex w-full max-w-[680px] flex-col gap-6">
          <header className="flex flex-col gap-2">
            <Badge tone="russet" className="self-start">
              {assignment.track === "arabic" ? translate("Arabic assignment") : translate("Qur’an reading task")}
            </Badge>
            <h1 tabIndex={-1} className="font-display text-[32px] font-semibold leading-[38px] lg:text-[40px] lg:leading-[48px]">
              <ArabicAware text={assignment.title} />
            </h1>
            {assignment.dueDate ? (
              <p className={cn("text-[15px]", overdue ? "text-warning-fg" : "text-muted-foreground")}>
                <Clock className="me-1 inline size-4" aria-hidden="true" />
                {translate("Due {{date}}", { date: formatYmd(assignment.dueDate) })}
                {overdue ? (assignment.lateAllowed ? translate(" · Late work is still welcome.") : translate(" · This task has closed.")) : ""}
              </p>
            ) : null}
          </header>

          <section aria-labelledby="instr-h" className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5">
            <h2 id="instr-h" className="font-sans text-[16px] font-semibold">
              {translate("From your teacher")}
            </h2>
            <p className="text-[17px] leading-7">
              <ArabicAware text={assignment.instructions} />
            </p>
            {assignment.example ? (
              <p className="rounded-[12px] bg-background/70 p-3">
                <span className="text-sm font-semibold text-muted-foreground">{translate("Example: ")}</span>
                <ArabicAware text={assignment.example} />
              </p>
            ) : null}
          </section>

          {/* Persistent status for the latest attempt */}
          {last && !canEdit ? (
            last.status === "submitted" ? (
              <section aria-labelledby="status-h" className="flex flex-col gap-3 rounded-[16px] border border-border border-s-[3px] border-s-primary bg-card p-5">
                <h2 id="status-h" ref={statusHeading} tabIndex={-1} className="font-display text-[22px] font-semibold text-primary">
                  {translate("Sent to your teacher")}
                </h2>
                <p>
                  {translate("Attempt {{number}} sent {{date}}. Your teacher will review this.", { number: last.number, date: formatDateTime(last.submittedAt) })}
                </p>
                <AttemptBody attempt={last} />
                <Link href={backHref} className="inline-flex min-h-12 items-center self-start rounded-[14px] border-[1.5px] border-primary px-5 font-semibold text-primary hover:bg-white/50">
                  {translate("Back to lesson")}
                </Link>
              </section>
            ) : (
              <section id="feedback" aria-labelledby="feedback-h" className="scroll-mt-24 flex flex-col gap-4 rounded-[16px] border-[1.5px] border-[#b9cdb9] bg-card p-5">
                <h2 id="feedback-h" ref={statusHeading} tabIndex={-1} className="flex items-center gap-2 font-display text-[22px] font-semibold text-primary">
                  <MessageSquareText className="size-6" aria-hidden="true" /> {translate("Your teacher has one tip to practice")}
                </h2>
                {mark ? (
                  <p className="flex flex-wrap items-center gap-3">
                    <span className="font-semibold">{translate("Your mark")}</span>
                    <span className="font-display text-[26px] font-semibold leading-none tabular-nums">
                      <bdi>{mark.score}/{mark.outOf}</bdi>
                    </span>
                    <GradeBadge pct={(mark.score / mark.outOf) * 100} size="sm" />
                  </p>
                ) : null}
                <blockquote className="rounded-[12px] bg-accent p-4 text-[18px] leading-7">
                  <ArabicAware text={last.feedback!.nextStep} />
                </blockquote>
                <p className="text-sm text-muted-foreground">
                  {translate("{{reviewer}} · reviewed {{when}} · attempt {{number}}", { reviewer: last.feedback!.reviewer, when: formatDateTime(last.feedback!.reviewedAt), number: last.number })}
                </p>
                <details>
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold">{translate(translate("Your answer"))}</summary>
                  <AttemptBody attempt={last} />
                </details>
                <div className="flex flex-wrap gap-3">
                  {last.feedback!.revisionAllowed ? (
                    closed ? (
                      <p className="text-[15px] text-muted-foreground">{translate("A new try isn’t possible because this task has closed.")}</p>
                    ) : (
                      <Button size="child" onClick={() => setRevising(true)}>
                        {translate("Try again")}
                      </Button>
                    )
                  ) : null}
                  <Link href={backHref} className="inline-flex min-h-12 items-center rounded-[14px] border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background">
                    {translate("View lesson")}
                  </Link>
                </div>
              </section>
            )
          ) : null}

          {canEdit ? (
            closed ? (
              <Alert tone="info" title={translate("This task has closed")}>
                {translate("The due date has passed and late work isn’t accepted for this task. Your teacher will listen in class instead.")}
              </Alert>
            ) : previewing ? (
              <section aria-labelledby="preview-h" className="fade-in flex flex-col gap-4 rounded-[16px] border border-border bg-card p-5">
                <h2 id="preview-h" className="font-display text-[22px] font-semibold">
                  {translate("Check your work before sending")}
                </h2>
                {text.trim() ? (
                  <p dir="auto" className="whitespace-pre-wrap rounded-[12px] bg-background/70 p-4 text-[18px] leading-8">
                    {text.trim()}
                  </p>
                ) : null}
                {recording ? <p>{translate("Recording: {{name}}", { name: recording.name })}</p> : null}
                {submitError ? <Alert tone="error" action={<Button size="sm" onClick={submit}>{translate("Try again")}</Button>}>{submitError}</Alert> : null}
                <div className="flex flex-col-reverse gap-3 sm:flex-row">
                  <Button variant="secondary" size="child" onClick={() => setPreviewing(false)} disabled={submitting}>
                    {translate("Edit")}
                  </Button>
                  <Button size="child" onClick={submit} pending={submitting} pendingLabel={translate("Sending…")}>
                    {translate("Submit work")}
                  </Button>
                </div>
              </section>
            ) : (
              <section aria-labelledby="answer-h" className="flex flex-col gap-4">
                <h2 id="answer-h" className="font-display text-[22px] font-semibold">
                  {last ? translate("Attempt {{number}}", { number: last.number + 1 }) : translate("Your answer")}
                </h2>
                {assignment.responseType === "recording" ? <RecordingInput value={recording} onChange={setRecording} /> : null}
                <Field>
                  <FieldLabel htmlFor="answer" required={assignment.responseType === "text"}>
                    {assignment.responseType === "text" ? translate("Your sentences") : translate("Note for your teacher (optional)")}
                  </FieldLabel>
                  <Textarea
                    id="answer"
                    ref={textRef}
                    dir="auto"
                    rows={6}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    className="text-[18px] leading-8"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={`answer-desc${error ? " answer-err" : ""}`}
                  />
                  <FieldDescription id="answer-desc">
                    {translate("Arabic or English letters are both fine. {{used}}/{{limit}} characters.", { used: text.length, limit: assignment.maxChars })}
                  </FieldDescription>
                  <FieldError id="answer-err">{error}</FieldError>
                </Field>
                <p role="status" className="text-sm text-muted-foreground">
                  {saveStatus === "saving" ? translate("Saving draft…") : saveStatus === "saved" ? translate("Draft saved") : saveStatus === "error" ? translate("Couldn’t save the draft. Your text is still here.") : ""}
                </p>
                <Button size="child" className="self-start" onClick={openPreview}>
                  {translate("Review and send")}
                </Button>
              </section>
            )
          ) : null}

          {attempts.length > 1 || (attempts.length === 1 && canEdit) ? (
            <section aria-labelledby="hist-h" className="flex flex-col gap-3">
              <h2 id="hist-h" className="font-display text-[20px] font-semibold">
                {translate("Attempt history")}
              </h2>
              <ol className="flex flex-col gap-3">
                {attempts.map((a) => (
                  <li key={a.id} className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4">
                    <p className="font-semibold">
                      {translate("Attempt {{number}} · sent {{when}} ·", { number: a.number, when: formatDateTime(a.submittedAt) })}{" "}{a.status === "reviewed" ? translate("Reviewed") : translate("Waiting for feedback")}
                    </p>
                    <AttemptBody attempt={a} />
                    {a.feedback ? <p className="text-[15px]"><strong>{translate("Teacher’s tip:")}</strong> {a.feedback.nextStep}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </main>

      <LeaveGuard when={dirty} />
    </div>
  );
}

function AttemptBody({ attempt }: { attempt: Attempt }) {
  const { t: translate } = useTranslation();
  return (
    <div className="flex flex-col gap-2">
      {attempt.text ? (
        <p dir="auto" className="whitespace-pre-wrap rounded-[12px] bg-background/70 p-3 text-[17px] leading-7">
          {attempt.text}
        </p>
      ) : null}
      {attempt.recording ? (
        <p className="text-[15px] text-muted-foreground">
          {attempt.recording.source === "in_class" ? translate("Reading in class") : translate("Recording: {{name}}", { name: attempt.recording.name })}
        </p>
      ) : null}
    </div>
  );
}
