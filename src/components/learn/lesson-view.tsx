"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardList, FileText, MonitorPlay, NotebookPen, Volume2 } from "@/components/ui/icons";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { LessonStateBadge } from "@/components/learn/learn-cards";
import { JoinClassButton } from "@/components/shared/join-class";
import { AttachmentLink } from "@/components/files/file-ui";
import { resourcesForLesson } from "@/lib/materials";
import { setLessonComplete } from "@/lib/actions";
import { formatSession, formatYmd } from "@/lib/dates";
import { canJoin, joinInfo } from "@/lib/schedule";
import { attemptsFor } from "@/lib/selectors";
import { speak, stopSpeaking } from "@/lib/speech";
import { ApiError } from "@/lib/store";
import { useNow } from "@/lib/use-now";
import type { AppState, LearnerProgress, Lesson, Material } from "@/lib/types";

function LessonTextMaterial({ material }: { material: Material }) {
  const { t: translate } = useTranslation();
  const [hideMeanings, setHideMeanings] = React.useState(false);
  const [revealed, setRevealed] = React.useState<number[]>([]);
  const [audioNote, setAudioNote] = React.useState("");
  React.useEffect(() => stopSpeaking, []);
  const lines = material.body ?? [];
  const words = lines.map((line) => line.split(" — "));
  const isWordList = words.length > 0 && words.every(
    ([arabic, pronunciation, meaning, extra]) =>
      /\p{Script=Arabic}/u.test(arabic) && pronunciation && meaning && extra === undefined,
  );

  function playWord(arabic: string) {
    setAudioNote(speak(arabic, "ar") ? "" : "Arabic audio is unavailable on this device. You can use the pronunciation shown under each word.");
  }

  return (
    <div className="card-surface @container min-w-0 px-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
        <h3 className="font-sans font-semibold">{material.label}</h3>
        {isWordList ? (
          <Button type="button" variant="secondary" className="px-3" onClick={() => {
            setHideMeanings(!hideMeanings);
            setRevealed([]);
          }}>
            {hideMeanings ? translate("Show all meanings") : translate("Hide meanings")}
          </Button>
        ) : null}
      </div>
      <ul className="grid gap-x-6 @min-[620px]:grid-cols-2 @min-[1080px]:grid-cols-3">
        {isWordList ? words.map(([arabic, pronunciation, meaning], index) => (
          <li key={index} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border py-2">
            <div className="min-w-0">
              <p className="font-arabic text-[26px] leading-8"><bdi lang="ar" dir="rtl">{arabic}</bdi></p>
              <p className="break-words text-sm text-muted-foreground">{pronunciation}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {hideMeanings ? (
                <Button type="button" variant="ghost" className="whitespace-normal px-2" aria-expanded={revealed.includes(index)}
                  onClick={() => setRevealed((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index])}>
                  {revealed.includes(index) ? meaning : translate("Reveal")}
                  <span className="sr-only">{" "}{translate("· meaning of {{pronunciation}}", { pronunciation })}</span>
                </Button>
              ) : (
                <span className="px-2 text-[15px] font-medium">{meaning}</span>
              )}
              <Button type="button" variant="ghost" size="icon" className="bg-accent text-primary hover:bg-primary hover:text-primary-foreground" aria-label={translate("Listen to {{pronunciation}}", { pronunciation })} onClick={() => playWord(arabic)}>
                <Volume2 aria-hidden="true" />
              </Button>
            </div>
          </li>
        )) : lines.map((line, index) => (
          <li key={index} className="break-words border-t border-border py-2.5"><ArabicAware text={line} /></li>
        ))}
      </ul>
      {isWordList ? <p role="status" className={audioNote ? "pb-3 text-sm text-muted-foreground" : "sr-only"}>{translate(audioNote)}</p> : null}
    </div>
  );
}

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
  const { t: translate } = useTranslation();
  const practice = lesson.practiceId ? state.practices.find((p) => p.id === lesson.practiceId) : undefined;
  const assignment = lesson.assignmentId ? state.assignments.find((a) => a.id === lesson.assignmentId) : undefined;
  const pp = practice ? progress.practice[practice.id] : undefined;
  const attempts = assignment && learnerId ? attemptsFor(state, learnerId, assignment.id) : [];
  const last = attempts[attempts.length - 1];
  const complete = progress.lessonsComplete.includes(lesson.id);
  const assignmentDate = assignment?.availableFrom ?? lesson.date;
  const asgOpen = !!assignment && assignmentDate <= today;
  const shared = resourcesForLesson(state, lesson);
  const [completeErr, setCompleteErr] = React.useState<string | null>(null);
  const [savingComplete, setSavingComplete] = React.useState(false);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const now = useNow(30_000);
  const info = joinInfo(lesson, now);
  const questionCount = practice?.questions.length ?? 0;
  const questionNumber = Math.min((pp?.currentIndex ?? 0) + 1, questionCount);
  const solved = practice?.questions.filter((q) => pp?.answers[q.id]?.status === "correct").length ?? 0;

  React.useEffect(() => {
    const root = contentRef.current;
    if (!root) return;

    const followHash = () => {
      const id = window.location.hash.slice(1);
      const section = Array.from(root.querySelectorAll<HTMLElement>("section[id]")).find((el) => el.id === id);
      if (!section) return;
      section.scrollIntoView({ block: "start", behavior: "instant" });
      section.querySelector("h2")?.focus({ preventScroll: true });
    };

    followHash();
    window.addEventListener("hashchange", followHash);
    return () => window.removeEventListener("hashchange", followHash);
  }, [lesson.id]);

  const LessonLink = preview ? "a" : Link;

  // One leading action (spec 09)
  let lead: React.ReactNode = null;
  if (canJoin(info) && !preview) {
    lead = <JoinClassButton lesson={lesson} learnerId={learnerId} now={now} size="child" />;
  } else if (practice && !pp?.completed && lesson.date <= today) {
    lead = (
      <Button asChild size="child" className="max-w-full whitespace-normal px-4 py-2">
        <LessonLink href={preview ? "#activity" : `/learn/practice/${practice.id}`}>
          {preview ? translate("View practice") : pp ? translate("Continue at question {{questionNumber}}", { questionNumber }) : translate("Start practice")} <ArrowRight aria-hidden="true" />
        </LessonLink>
      </Button>
    );
  } else if (assignment && (!last || (last.status === "reviewed" && !last.feedbackSeen)) && asgOpen) {
    lead = (
      <Button asChild size="child" className="max-w-full whitespace-normal px-4 py-2">
        <LessonLink href={preview ? "#assignment" : `/learn/assignments/${assignment.id}`}>
          {last ? translate("See feedback") : preview ? translate("View assignment") : translate("Open assignment")} <ArrowRight aria-hidden="true" />
        </LessonLink>
      </Button>
    );
  }

  async function toggleComplete() {
    if (!learnerId) return;
    setSavingComplete(true);
    setCompleteErr(null);
    try {
      await setLessonComplete(learnerId, lesson.id, !complete);
    } catch (e) {
      setCompleteErr(e instanceof ApiError ? translate(e.message) : translate("That didn’t save. Try again."));
    } finally {
      setSavingComplete(false);
    }
  }

  return (
    <div className="mx-auto grid w-full @container/lesson max-w-[1600px] gap-4">
      <header className="flex min-w-0 flex-col gap-3 @min-[900px]/lesson:flex-row @min-[900px]/lesson:items-center @min-[900px]/lesson:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="russet">{lesson.track === "arabic" ? translate("Arabic") : translate("Qur’an")}{" "}{translate("· Week {{week}}", { week: lesson.week })}</Badge>
            <span aria-hidden="true" className="h-3 w-px bg-input" />
            <LessonStateBadge lesson={lesson} progress={progress} today={today} />
          </div>
          <h1 tabIndex={-1} id="lesson-title" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
            <ArabicAware text={lesson.title} />
          </h1>
          <p className="max-w-[80ch] text-muted-foreground">
            <span className="font-semibold text-foreground">{translate("Goal:")}{" "}</span>
            <ArabicAware text={lesson.objective} />
          </p>
        </div>
        {lead ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {lead}
          </div>
        ) : null}
      </header>

      <div ref={contentRef} className="grid min-w-0 gap-4">
        <div className="grid gap-4 @min-[900px]/lesson:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <section id="session" aria-labelledby="session-h" className="card-surface scroll-mt-20 flex flex-col gap-2 p-4 sm:p-5">
            <h2 id="session-h" tabIndex={-1} className="flex items-center gap-2 font-display text-[24px] font-semibold leading-tight">
              <MonitorPlay className="size-5 text-russet" aria-hidden="true" />
              {translate("Live class")}
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <p className={lesson.session === "cancelled" ? "line-through" : "font-semibold"}>
                  {translate("{{when}} · {{durationMin}} minutes", { when: formatSession(lesson.date, lesson.time), durationMin: lesson.durationMin })}
                </p>
                <p className="flex items-center gap-1.5 text-[14.5px] text-muted-foreground">
                  {translate("Google Meet")}{info.status === "ended" ? translate(" · Class finished") : ""}
                </p>
                {lesson.session === "cancelled" ? (
                  <p>{translate("This class was cancelled. Your teacher will tell you what to do instead.")}</p>
                ) : lesson.session === "rescheduled" && lesson.rescheduledFrom ? (
                  <p>
                    <strong>{translate("Moved.")}</strong>{" "}{translate("The new time is shown above. It was {{when}}.", { when: formatSession(lesson.rescheduledFrom.date, lesson.rescheduledFrom.time) })}
                  </p>
                ) : info.status !== "ended" ? (
                  <p className="text-[14.5px] text-muted-foreground">{translate("Join class unlocks 10 minutes before the start. Times are Eastern Time (ET).")}</p>
                ) : null}
              </div>
              {info.status === "ended" && lesson.recap ? (
                <a href="#recap" className={buttonVariants({ variant: "secondary" })}>{translate("Read recap")}{" "}<ArrowRight aria-hidden="true" /></a>
              ) : null}
              {info.status !== "ended" && info.status !== "cancelled" && !preview ? (
                <JoinClassButton lesson={lesson} learnerId={learnerId} now={now} size="child" className="sm:w-[220px] [&_button]:w-full" />
              ) : null}
            </div>
            {canJoin(info) && !preview ? (
              <p className="text-[14px] text-muted-foreground">
                {translate("If Google Meet doesn’t open, allow pop-ups for this site and press Join class again. Still stuck? Ask your parent or guardian to contact your teacher.")}
              </p>
            ) : null}
          </section>

          <section id="recap" aria-labelledby="recap-h" className="card-surface scroll-mt-20 flex flex-col gap-2 p-4 sm:p-5">
            <h2 id="recap-h" tabIndex={-1} className="flex items-center gap-2 font-display text-[24px] font-semibold leading-tight">
              <BookOpen className="size-5 text-russet" aria-hidden="true" />
              {translate("Recap")}
            </h2>
            {lesson.recap ? (
              <p className="text-[17px] leading-8">
                <ArabicAware text={lesson.recap} />
              </p>
            ) : (
              <p className="text-muted-foreground">{translate("The recap appears here after the class.")}</p>
            )}
            {lesson.replay === "unavailable" ? (
              <p className="text-sm text-muted-foreground">{translate("Replay unavailable")}</p>
            ) : null}
          </section>
        </div>

        <section id="materials" aria-labelledby="materials-h" className="scroll-mt-20 flex flex-col gap-2">
          <h2 id="materials-h" tabIndex={-1} className="flex items-center gap-2 px-1 font-display text-[24px] font-semibold">
            <FileText className="size-5 text-russet" aria-hidden="true" />
            {translate("Materials")}
          </h2>
          {lesson.materials.length === 0 && shared.length === 0 ? <p className="text-muted-foreground">{translate("No materials for this lesson.")}</p> : null}
          {shared.map((r) => (
            <div key={r.id} className="card-surface flex flex-col gap-2 p-4 sm:p-5">
              <h3 className="font-sans font-semibold">{r.title}</h3>
              {r.description ? <p className="text-[15px] text-muted-foreground">{r.description}</p> : null}
              {r.files.map((f) => (
                <AttachmentLink key={f.id} asset={f} />
              ))}
            </div>
          ))}
          {lesson.materials.map((m) =>
            m.kind === "text" ? (
              <LessonTextMaterial key={m.id} material={m} />
            ) : (
              <div key={m.id} className="card-surface flex items-start gap-3 p-4 sm:p-5">
                <FileText className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <h3 className="break-words font-sans font-semibold">{m.label}</h3>
                  <p className="text-sm text-muted-foreground">
                    {[m.fileType, m.sizeKb ? `${m.sizeKb} KB` : null, translate("Download unavailable")].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
            ),
          )}
        </section>

        <div className="grid gap-4 empty:hidden @min-[900px]/lesson:grid-flow-col @min-[900px]/lesson:auto-cols-fr">
          {practice || lesson.activity ? (
            <section id="activity" aria-labelledby="activity-h" className="card-surface scroll-mt-20 flex flex-col gap-2 p-4 sm:p-5">
              <h2 id="activity-h" tabIndex={-1} className="flex items-center gap-2 font-display text-[24px] font-semibold leading-tight">
                <NotebookPen className="size-5 text-russet" aria-hidden="true" />
                {translate("Practice")}
              </h2>
              {lesson.activity ? <p className="text-[17px]"><ArabicAware text={lesson.activity} /></p> : null}
              {practice ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold">{practice.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {pp?.completed ? translate("Practice complete") : translate("{{solved}} of {{questionCount}} questions solved", { solved, questionCount })}
                  </p>
                </div>
              ) : null}
              {questionCount > 0 ? (
                <progress aria-label={translate("Practice progress")} max={questionCount} value={solved}
                  className="h-2 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary" />
              ) : null}
              {practice && lesson.date <= today && !preview ? (
                <Button variant={pp?.completed ? "secondary" : "primary"} size="child" asChild className="mt-1 self-start whitespace-normal px-4 py-2">
                  <Link href={`/learn/practice/${practice.id}`}>
                    {pp?.completed ? translate("Practice again") : pp ? translate("Continue practice") : translate("Start practice")}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}
              {pp && !pp.completed && questionNumber > 0 && lesson.date <= today ? (
                <p className="text-sm text-muted-foreground">
                  {translate("Question {{questionNumber}} of {{questionCount}}", { questionNumber, questionCount })}
                </p>
              ) : null}
              {practice && lesson.date > today ? <p className="text-sm text-muted-foreground">{translate("Practice opens {{date}}.", { date: formatYmd(lesson.date) })}</p> : null}
            </section>
          ) : null}

          {assignment ? (
            <section id="assignment" aria-labelledby="assignment-h" className="card-surface scroll-mt-20 flex flex-col gap-2 p-4 sm:p-5">
              <h2 id="assignment-h" tabIndex={-1} className="flex items-center gap-2 font-display text-[24px] font-semibold leading-tight">
                <ClipboardList className="size-5 text-russet" aria-hidden="true" />
                {translate("Assignment")}
              </h2>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    <ArabicAware text={assignment.title} />
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {!asgOpen ? translate("Opens {{date}}", { date: formatYmd(assignmentDate) }) : !last ? translate("Not sent yet") : last.status === "submitted" ? translate("Sent · waiting for feedback") : last.feedbackSeen ? translate("Feedback read") : translate("Feedback ready")}
                  </p>
                </div>
                {asgOpen && !preview ? (
                  <Button variant="secondary" asChild>
                    <Link href={`/learn/assignments/${assignment.id}`}>{last?.status === "reviewed" ? translate("See feedback") : translate("Open assignment")}</Link>
                  </Button>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>

        {learnerId && lesson.date <= today ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4">
            <Button size="child" className="self-start whitespace-normal bg-foreground py-2 text-white hover:bg-russet" onClick={toggleComplete} pending={savingComplete} pendingLabel={translate("Saving…")}>
              {complete ? translate("Lesson complete · Undo") : translate("Mark lesson complete")}
            </Button>
            <p className="text-sm text-muted-foreground">{translate("Marking the lesson complete doesn’t send your assignment.")}</p>
            {completeErr ? <Alert tone="error" action={<Button size="sm" onClick={toggleComplete}>{translate("Retry")}</Button>}>{completeErr}</Alert> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
