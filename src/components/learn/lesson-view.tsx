"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, FileText, MonitorPlay } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { LessonStateBadge } from "@/components/learn/learn-cards";
import { JoinClassButton } from "@/components/shared/join-class";
import { AttachmentLink } from "@/components/files/file-ui";
import { resourcesForLesson } from "@/lib/materials";
import { setLessonComplete } from "@/lib/actions";
import { formatSession } from "@/lib/dates";
import { canJoin, joinInfo } from "@/lib/schedule";
import { attemptsFor } from "@/lib/selectors";
import { ApiError } from "@/lib/store";
import { useNow } from "@/lib/use-now";
import type { AppState, LearnerProgress, Lesson } from "@/lib/types";

const SECTIONS = [
  { id: "session", label: "Live class" },
  { id: "recap", label: "Recap" },
  { id: "materials", label: "Materials" },
  { id: "activity", label: "Practice" },
  { id: "assignment", label: "Assignment" },
];

function ArabicAware({ text }: { text: string }) {
  // Wrap runs of Arabic script so they get lang/dir and the Arabic font.
  const parts = text.split(/([؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿][؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿\s]*[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]|[؀-ۿ])/);
  return (
    <>
      {parts.map((p, i) =>
        /[؀-ۿ]/.test(p) ? (
          <bdi key={i} lang="ar" dir="rtl" className="font-arabic text-[1.25em]">
            {p}
          </bdi>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
}

export { ArabicAware };

/**
 * Learner lesson template (also used for the teacher's Preview, with `preview`).
 */
export function LessonView({
  state,
  lesson,
  progress,
  today,
  learnerId,
  preview,
}: {
  state: AppState;
  lesson: Lesson;
  progress: LearnerProgress;
  today: string;
  learnerId?: string;
  preview?: boolean;
}) {
  const practice = lesson.practiceId ? state.practices.find((p) => p.id === lesson.practiceId) : undefined;
  const assignment = lesson.assignmentId ? state.assignments.find((a) => a.id === lesson.assignmentId) : undefined;
  const pp = practice ? progress.practice[practice.id] : undefined;
  const attempts = assignment && learnerId ? attemptsFor(state, learnerId, assignment.id) : [];
  const last = attempts[attempts.length - 1];
  const complete = progress.lessonsComplete.includes(lesson.id);
  const asgOpen = !!assignment && (assignment.availableFrom ?? lesson.date) <= today;
  const shared = resourcesForLesson(state, lesson);
  const [completeErr, setCompleteErr] = React.useState<string | null>(null);
  const [savingComplete, setSavingComplete] = React.useState(false);
  const [fileErr, setFileErr] = React.useState<string | null>(null);
  const now = useNow(30_000);
  const info = joinInfo(lesson, now);

  // Deep links bring focus to the requested section.
  React.useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      const el = document.getElementById(hash);
      if (el) {
        el.scrollIntoView({ block: "start" });
        (el.querySelector("h2") as HTMLElement | null)?.focus();
      }
    }
  }, []);

  // One leading action (spec 09)
  let lead: React.ReactNode = null;
  if (canJoin(info) && !preview) {
    lead = <JoinClassButton lesson={lesson} learnerId={learnerId} now={now} size="child" />;
  } else if (practice && !pp?.completed && lesson.date <= today) {
    lead = (
      <Link href={preview ? "#activity" : `/learn/practice/${practice.id}`} className="inline-flex min-h-12 items-center gap-2 rounded-[14px] bg-primary px-6 text-[17px] font-semibold text-white hover:bg-primary-hover">
        {pp && Object.keys(pp.answers).length ? `Continue practice · question ${pp.currentIndex + 1}` : "Start practice"} <ArrowRight className="size-5" aria-hidden="true" />
      </Link>
    );
  } else if (assignment && (!last || (last.status === "reviewed" && !last.feedbackSeen)) && asgOpen) {
    lead = (
      <Link href={preview ? "#assignment" : `/learn/assignments/${assignment.id}`} className="inline-flex min-h-12 items-center gap-2 rounded-[14px] bg-primary px-6 text-[17px] font-semibold text-white hover:bg-primary-hover">
        {last ? "See feedback" : "Open assignment"} <ArrowRight className="size-5" aria-hidden="true" />
      </Link>
    );
  }

  const outline = SECTIONS.filter((s) => (s.id === "activity" ? !!practice || !!lesson.activity : s.id === "assignment" ? !!assignment : true));

  async function toggleComplete() {
    if (!learnerId) return;
    setSavingComplete(true);
    setCompleteErr(null);
    try {
      await setLessonComplete(learnerId, lesson.id, !complete);
    } catch (e) {
      setCompleteErr(e instanceof ApiError ? e.message : "That didn’t save. Try again.");
    } finally {
      setSavingComplete(false);
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-[1100px] gap-8 lg:grid-cols-[220px_minmax(0,680px)] lg:justify-between">
      <nav aria-label="Lesson outline" className="hidden lg:block">
        <div className="sticky top-24 flex flex-col gap-1">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">In this lesson</p>
          {outline.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="flex min-h-11 items-center rounded-[10px] px-3 text-[15px] hover:bg-muted">
              {s.label}
            </a>
          ))}
        </div>
      </nav>

      <article className="flex min-w-0 flex-col gap-8">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="russet">{lesson.track === "arabic" ? "Arabic" : "Qur’an"} · Week {lesson.week}</Badge>
            <LessonStateBadge lesson={lesson} progress={progress} today={today} />
          </div>
          <h1 tabIndex={-1} id="lesson-title" className="font-display text-[32px] font-semibold leading-[38px] lg:text-[44px] lg:leading-[52px]">
            <ArabicAware text={lesson.title} />
          </h1>
          <p className="text-[17px] text-muted-foreground">
            <span className="font-semibold text-foreground">Goal: </span>
            <ArabicAware text={lesson.objective} />
          </p>
          {lead ? <div className="mt-1">{lead}</div> : null}
        </header>

        <div className="lg:hidden">
          <Accordion type="single" collapsible className="rounded-[14px] border border-border bg-card px-4">
            <AccordionItem value="outline">
              <AccordionTrigger headingLevel={2}>In this lesson</AccordionTrigger>
              <AccordionContent>
                <ul className="flex flex-col">
                  {outline.map((s) => (
                    <li key={s.id}>
                      <a href={`#${s.id}`} className="flex min-h-11 items-center text-foreground underline-offset-4 hover:underline">
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>

        <section id="session" aria-labelledby="session-h" className="scroll-mt-24 flex flex-col gap-3">
          <h2 id="session-h" tabIndex={-1} className="font-display text-[24px] font-semibold">
            Live class
          </h2>
          <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <p className={lesson.session === "cancelled" ? "line-through" : "font-semibold"}>
                {formatSession(lesson.date, lesson.time)} · {lesson.durationMin} minutes
              </p>
              <p className="flex items-center gap-1.5 text-[14.5px] text-muted-foreground">
                <MonitorPlay className="size-4" aria-hidden="true" /> Google Meet
              </p>
              {lesson.session === "cancelled" ? (
                <p>This class was cancelled. Your teacher will tell you what to do instead.</p>
              ) : lesson.session === "rescheduled" && lesson.rescheduledFrom ? (
                <p>
                  <strong>Moved.</strong> The new time is shown above. It was {formatSession(lesson.rescheduledFrom.date, lesson.rescheduledFrom.time)}.
                </p>
              ) : info.status === "ended" ? (
                <p className="text-muted-foreground">This class has finished. The recap is below.</p>
              ) : (
                <p className="text-[14.5px] text-muted-foreground">Join class unlocks 10 minutes before the start. Times are Eastern Time (ET).</p>
              )}
            </div>
            {info.status !== "ended" && info.status !== "cancelled" && !preview ? (
              <JoinClassButton lesson={lesson} learnerId={learnerId} now={now} className="sm:w-[220px] [&_button]:w-full" />
            ) : null}
          </div>
          {canJoin(info) && !preview ? (
            <p className="text-[14px] text-muted-foreground">
              If Google Meet doesn’t open, allow pop-ups for this site and press Join class again. Still stuck? Ask your parent or guardian to contact your teacher.
            </p>
          ) : null}
        </section>

        <section id="recap" aria-labelledby="recap-h" className="scroll-mt-24 flex flex-col gap-3">
          <h2 id="recap-h" tabIndex={-1} className="font-display text-[24px] font-semibold">
            Recap
          </h2>
          {lesson.recap ? (
            <p className="text-[17px] leading-8">
              <ArabicAware text={lesson.recap} />
            </p>
          ) : (
            <p className="text-muted-foreground">The recap appears here after the class.</p>
          )}
          {lesson.replay === "unavailable" ? (
            <Alert tone="info">A replay isn’t available for this class. The recap above covers what we did.</Alert>
          ) : null}
        </section>

        <section id="materials" aria-labelledby="materials-h" className="scroll-mt-24 flex flex-col gap-3">
          <h2 id="materials-h" tabIndex={-1} className="font-display text-[24px] font-semibold">
            Materials
          </h2>
          {lesson.materials.length === 0 && shared.length === 0 ? <p className="text-muted-foreground">No materials for this lesson.</p> : null}
          {shared.map((r) => (
            <div key={r.id} className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4">
              <h3 className="font-sans font-semibold">{r.title}</h3>
              {r.description ? <p className="text-[15px] text-muted-foreground">{r.description}</p> : null}
              {r.files.map((f) => (
                <AttachmentLink key={f.id} asset={f} />
              ))}
            </div>
          ))}
          {lesson.materials.map((m) =>
            m.kind === "text" ? (
              <div key={m.id} className="rounded-[14px] border border-border bg-card p-4">
                <h3 className="font-sans font-semibold">{m.label}</h3>
                <ul className="mt-2 flex flex-col gap-1">
                  {m.body?.map((line) => (
                    <li key={line} className="text-[17px]">
                      <ArabicAware text={line} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div key={m.id} className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4">
                <button
                  type="button"
                  onClick={() => setFileErr("This download couldn’t load. The word list above has the same words.")}
                  className="inline-flex min-h-12 items-center gap-2 self-start font-semibold text-primary underline underline-offset-4"
                >
                  <FileText className="size-5" aria-hidden="true" /> {m.label} ({m.fileType}, {m.sizeKb} KB)
                </button>
                {fileErr ? <Alert tone="warning">{fileErr}</Alert> : null}
              </div>
            ),
          )}
        </section>

        {practice || lesson.activity ? (
          <section id="activity" aria-labelledby="activity-h" className="scroll-mt-24 flex flex-col gap-3">
            <h2 id="activity-h" tabIndex={-1} className="font-display text-[24px] font-semibold">
              Practice
            </h2>
            {lesson.activity ? <p className="text-[17px]"><ArabicAware text={lesson.activity} /></p> : null}
            {practice ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-card p-4">
                <div>
                  <p className="font-semibold">{practice.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {practice.questions.length} questions · {pp?.completed ? "Complete" : pp && Object.keys(pp.answers).length ? `Stopped at question ${pp.currentIndex + 1}` : "Not started"}
                  </p>
                </div>
                {lesson.date <= today && !preview ? (
                  <Link href={`/learn/practice/${practice.id}`} className="inline-flex min-h-12 items-center rounded-[14px] border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background">
                    {pp?.completed ? "Practice again" : pp ? "Continue" : "Start"}
                  </Link>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        {assignment ? (
          <section id="assignment" aria-labelledby="assignment-h" className="scroll-mt-24 flex flex-col gap-3">
            <h2 id="assignment-h" tabIndex={-1} className="font-display text-[24px] font-semibold">
              Assignment
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-card p-4">
              <div>
                <p className="font-semibold">
                  <ArabicAware text={assignment.title} />
                </p>
                <p className="text-sm text-muted-foreground">
                  {!last ? "Not sent yet" : last.status === "submitted" ? "Sent · waiting for feedback" : last.feedbackSeen ? "Feedback read" : "Feedback ready"}
                </p>
              </div>
              {asgOpen && !preview ? (
                <Link href={`/learn/assignments/${assignment.id}`} className="inline-flex min-h-12 items-center rounded-[14px] border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background">
                  Open assignment
                </Link>
              ) : null}
            </div>
          </section>
        ) : null}

        {learnerId && lesson.date <= today ? (
          <div className="flex flex-col gap-2 border-t border-border pt-6">
            <Button variant={complete ? "secondary" : "primary"} size="child" className="self-start" onClick={toggleComplete} pending={savingComplete} pendingLabel="Saving…">
              {complete ? (
                <>
                  Lesson complete · Undo
                </>
              ) : (
                "Mark lesson complete"
              )}
            </Button>
            <p className="text-sm text-muted-foreground">Marking the lesson complete doesn’t send your assignment.</p>
            {completeErr ? <Alert tone="error" action={<Button size="sm" onClick={toggleComplete}>Retry</Button>}>{completeErr}</Alert> : null}
          </div>
        ) : null}
      </article>
    </div>
  );
}
