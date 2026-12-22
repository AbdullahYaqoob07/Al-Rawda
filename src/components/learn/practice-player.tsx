"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Lightbulb, RotateCcw, Volume2, X } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ProgressBar } from "@/components/ui/misc";
import { Picture } from "@/components/learn/pictures";
import {
  checkPracticeAnswer,
  goToQuestion,
  recordReplay,
  restartPractice,
  retryQuestion,
  setPracticeSelection,
  showHint,
} from "@/lib/actions";
import { speak } from "@/lib/speech";
import { ApiError } from "@/lib/store";
import type { AnswerState, Lesson, Practice, PracticeProgress, PracticeQuestion } from "@/lib/types";
import { cn } from "@/lib/utils";

const BLANK: AnswerState = { status: "unanswered", tries: 0, hintShown: false, hintUsed: false, replays: 0 };

export function PracticePlayer({ learnerId, practice, lesson, progress }: { learnerId: string; practice: Practice; lesson?: Lesson; progress?: PracticeProgress }) {
  const total = practice.questions.length;
  const index = Math.min(progress?.currentIndex ?? 0, total - 1);
  const q = practice.questions[index];
  const answer = progress?.answers[q.id] ?? BLANK;
  const completed = progress?.completed ?? false;
  const [reviewing, setReviewing] = React.useState(false);

  if (completed && !reviewing) {
    return <Completion practice={practice} progress={progress!} lesson={lesson} learnerId={learnerId} onReview={() => setReviewing(true)} />;
  }
  if (reviewing && progress) {
    return <ReviewAnswers practice={practice} progress={progress} onDone={() => setReviewing(false)} />;
  }
  return <QuestionView key={q.id} learnerId={learnerId} practice={practice} q={q} index={index} total={total} answer={answer} />;
}

function QuestionView({
  learnerId,
  practice,
  q,
  index,
  total,
  answer,
}: {
  learnerId: string;
  practice: Practice;
  q: PracticeQuestion;
  index: number;
  total: number;
  answer: AnswerState;
}) {
  const { t: translate } = useTranslation();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const feedbackRef = React.useRef<HTMLDivElement>(null);
  const [checking, setChecking] = React.useState(false);
  const [advancing, setAdvancing] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [audioNote, setAudioNote] = React.useState<string | null>(null);
  const [started, setStarted] = React.useState(answer.tries > 0 || !!answer.selected || (answer.sequence?.length ?? 0) > 0);

  React.useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const isPhrase = q.type === "phrase_builder";
  const sequence = answer.sequence ?? [];
  const hasAnswer = isPhrase ? sequence.length > 0 : !!answer.selected;
  const locked = answer.status !== "unanswered";

  async function check() {
    if (checking || !hasAnswer) return; // ignore a second tap while saving
    setChecking(true);
    setSaveError(null);
    try {
      await checkPracticeAnswer(learnerId, practice.id, q, practice.title);
      requestAnimationFrame(() => feedbackRef.current?.focus());
    } catch (e) {
      setSaveError(e instanceof ApiError ? translate(e.message) : translate("Your answer wasn’t saved. Try again."));
    } finally {
      setChecking(false);
    }
  }

  async function next() {
    setAdvancing(true);
    setSaveError(null);
    try {
      await goToQuestion(learnerId, practice.id, index + 1, total);
    } catch (e) {
      setSaveError(e instanceof ApiError ? translate(e.message) : translate("We couldn’t move on. Try again."));
    } finally {
      setAdvancing(false);
    }
  }

  function playWord() {
    setStarted(true);
    recordReplay(learnerId, practice.id, q.id);
    const ok = speak(q.arabic, "ar");
    setAudioNote(ok ? null : "Audio couldn’t play on this device. Read the word on the card instead, or try again.");
  }

  function select(id: string) {
    // After a wrong answer, choosing another option starts the next try right away.
    if (answer.status === "correct" || checking) return;
    setStarted(true);
    setPracticeSelection(learnerId, practice.id, q.id, { selected: id });
  }

  function setSeq(next: string[]) {
    if (locked) return;
    setStarted(true);
    setPracticeSelection(learnerId, practice.id, q.id, { sequence: next });
  }

  const optionById = (id: string) => q.options.find((o) => o.id === id)!;
  const correctText =
    q.type === "listen_match" ? `${q.arabic} means ${q.meaning}.` : q.type === "picture_word" ? `${q.arabic} (${q.translit}) means ${q.meaning}.` : `${q.arabic} — ${q.meaning}`;

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-[15px] font-semibold" aria-live="off">
          {translate("Question {{current}} of {{total}}", { current: index + 1, total })}
        </p>
        <ProgressBar value={index} max={total} label={translate("Question {{current}} of {{total}}", { current: index + 1, total })} />
      </div>

      <section aria-labelledby="q-heading" className="rise-in flex flex-col gap-5 rounded-[20px] border border-border bg-card p-5 sm:p-7">
        <h1 id="q-heading" ref={headingRef} tabIndex={-1} className="font-display text-[26px] font-semibold leading-tight sm:text-[30px]">
          {q.prompt}
        </h1>

        {q.type === "listen_match" ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] bg-background/70 p-4">
            <div>
              <p lang="ar" dir="rtl" className="arabic-learning text-[40px] leading-[64px]">
                {q.arabic}
              </p>
              <p className="text-sm text-muted-foreground">{q.translit}</p>
            </div>
            <Button variant="outline" size="child" onClick={playWord}>
              <Volume2 aria-hidden="true" /> {answer.replays > 0 ? translate("Play again") : translate("Play word")}
            </Button>
          </div>
        ) : null}

        {q.type === "picture_word" && q.picture ? (
          <div className="grid place-items-center rounded-[14px] bg-syrup py-6">
            <Picture id={q.picture} className="size-24 text-russet" label={translate("Picture of a {{item}}", { item: q.meaning })} />
          </div>
        ) : null}

        {audioNote ? (
          <div role="status" className="flex flex-wrap items-center gap-3 text-[15px] text-muted-foreground">
            {translate(audioNote)}
            <Button size="sm" variant="ghost" onClick={playWord}>
              {translate("Try again")}
            </Button>
          </div>
        ) : null}

        {/* Choices */}
        {!isPhrase ? (
          <fieldset disabled={answer.status === "correct"}>
            <legend className="sr-only">{q.type === "listen_match" ? translate("Choose a picture") : translate("Choose a word")}</legend>
            <div className={cn("grid gap-3", q.options.length === 4 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3")}>
              {q.options.map((o) => {
                const selected = answer.selected === o.id;
                const isCorrect = locked && selected && answer.status === "correct";
                const isWrong = locked && selected && answer.status === "incorrect";
                return (
                  <label
                    key={o.id}
                    className={cn(
                      "relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-border bg-background/50 p-3 text-center transition-colors duration-[var(--dur-1)] hover:border-foreground/40",
                      "has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                      selected && !locked && "border-primary bg-accent",
                      isCorrect && "border-primary bg-accent",
                      isWrong && "border-destructive bg-[#f9ebe8]",
                    )}
                  >
                    <input
                      type="radio"
                      name={`q-${q.id}`}
                      value={o.id}
                      checked={selected}
                      onChange={() => select(o.id)}
                      className="sr-only"
                      aria-label={o.picture ? o.label : `${o.arabic} (${o.translit})`}
                    />
                    {o.picture ? (
                      <>
                        <Picture id={o.picture} className="size-12 text-russet" />
                        <span className="text-[16px] font-medium">{o.label}</span>
                      </>
                    ) : (
                      <>
                        <span lang="ar" dir="rtl" className="arabic-learning text-[30px] leading-[48px]">
                          {o.arabic}
                        </span>
                        <span className="text-sm text-muted-foreground">{o.translit}</span>
                      </>
                    )}
                    {isCorrect ? (
                      <span className="check-reveal absolute end-2 top-2 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[12px] font-bold text-white">
                        <Check className="size-3.5" aria-hidden="true" /> {translate("Correct")}
                      </span>
                    ) : null}
                    {isWrong ? (
                      <span className="absolute end-2 top-2 inline-flex items-center gap-1 rounded-full bg-destructive px-2 py-0.5 text-[12px] font-bold text-white">
                        <X className="size-3.5" aria-hidden="true" /> {translate("Not this one")}
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : (
          <PhraseBuilder q={q} sequence={sequence} locked={locked} status={answer.status} onChange={setSeq} optionById={optionById} />
        )}

        {/* Hint */}
        {answer.hintShown ? (
          <div className="fade-in flex items-start gap-3 rounded-[14px] border border-[#e2c38f] bg-warning-bg p-4 text-warning-fg">
            <Lightbulb className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p className="flex-1">
              <span className="font-semibold">{translate("Hint: ")}</span>
              {q.hint}
            </p>
            <Button size="sm" variant="ghost" onClick={() => showHint(learnerId, practice.id, q.id, false)}>
              {translate("Hide hint")}
            </Button>
          </div>
        ) : null}

        {/* Feedback (announced once) */}
        <div ref={feedbackRef} tabIndex={-1} aria-live="polite" className="min-h-0">
          {answer.status === "correct" ? (
            <p className="flex items-center gap-2 text-[17px] font-semibold text-primary">
              <span className="check-reveal grid size-8 place-items-center rounded-full bg-primary text-white">
                <Check className="size-5" aria-hidden="true" />
              </span>
              {translate("Correct! {{correctText}}", { correctText })}
              {answer.hintUsed ? <span className="text-[15px] font-normal text-muted-foreground">{" "}{translate("(with a hint)")}</span> : null}
            </p>
          ) : answer.status === "incorrect" ? (
            <p className="text-[17px]">
              <span className="font-semibold">{translate("Not quite, and that’s okay.")}</span>{" "}
              {isPhrase ? translate("Check the order of the words.") : translate("Look again at the word and the pictures.")}{" "}{translate("You can use a hint or try again.")}
            </p>
          ) : null}
        </div>

        {saveError ? (
          <Alert tone="error" action={<Button size="sm" onClick={answer.status === "correct" ? next : check}>{translate("Retry")}</Button>}>
            {saveError}
          </Alert>
        ) : null}

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {!answer.hintShown && answer.status !== "correct" ? (
              <Button variant="ghost" size="child" disabled={!started} onClick={() => showHint(learnerId, practice.id, q.id, true)}>
                <Lightbulb aria-hidden="true" /> {translate("Reveal a hint")}
              </Button>
            ) : null}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            {answer.status === "incorrect" ? (
              <Button size="child" onClick={() => retryQuestion(learnerId, practice.id, q.id)}>
                <RotateCcw aria-hidden="true" />{" "}{translate("Try again")}
              </Button>
            ) : answer.status === "correct" ? (
              <Button size="child" onClick={next} pending={advancing} pendingLabel={translate("Saving…")}>
                {index + 1 === total ? translate("Finish") : translate("Next question")}
              </Button>
            ) : (
              <Button size="child" onClick={check} disabled={!hasAnswer} pending={checking} pendingLabel={translate("Checking…")}>
                {translate("Check answer")}
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function PhraseBuilder({
  q,
  sequence,
  locked,
  status,
  onChange,
  optionById,
}: {
  q: PracticeQuestion;
  sequence: string[];
  locked: boolean;
  status: AnswerState["status"];
  onChange: (s: string[]) => void;
  optionById: (id: string) => PracticeQuestion["options"][number];
}) {
  const { t: translate } = useTranslation();
  const available = q.options.filter((o) => !sequence.includes(o.id));
  const move = (i: number, d: -1 | 1) => {
    const next = [...sequence];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p id="phrase-label" className="mb-2 text-[15px] font-semibold">
          {translate("Your sentence")}{" "}<span className="font-normal text-muted-foreground">{translate("(reads right to left)")}</span>
        </p>
        <ol
          aria-labelledby="phrase-label"
          dir="rtl"
          className={cn(
            "flex min-h-[84px] flex-wrap items-center gap-2 rounded-[14px] border-2 border-dashed border-input bg-background/60 p-3",
            status === "correct" && "border-solid border-primary bg-accent",
            status === "incorrect" && "border-solid border-destructive",
          )}
        >
          {sequence.length === 0 ? (
            <li dir="ltr" className="w-full text-center text-[15px] text-muted-foreground">
              {translate("Tap words below to build the sentence.")}
            </li>
          ) : null}
          {sequence.map((id, i) => {
            const o = optionById(id);
            return (
              <li key={id} className="flex items-center gap-1 rounded-[14px] border border-border bg-card p-1">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => onChange(sequence.filter((x) => x !== id))}
                  className="min-h-12 rounded-[10px] px-3 hover:bg-muted"
                  aria-label={translate("Remove {{translit}}, word {{number}}", { translit: o.translit, number: i + 1 })}
                >
                  <span lang="ar" className="arabic-learning">
                    {o.arabic}
                  </span>
                </button>
                {!locked && sequence.length > 1 ? (
                  <span dir="ltr" className="flex flex-col">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid h-6 w-8 place-items-center rounded hover:bg-muted disabled:opacity-30" aria-label={translate("Move {{translit}} earlier", { translit: o.translit })}>
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === sequence.length - 1} className="grid h-6 w-8 place-items-center rounded hover:bg-muted disabled:opacity-30" aria-label={translate("Move {{translit}} later", { translit: o.translit })}>
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </button>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
      <div>
        <p id="bank-label" className="mb-2 text-[15px] font-semibold">
          {translate("Word bank")}
        </p>
        <ul aria-labelledby="bank-label" className="flex flex-wrap gap-2" dir="rtl">
          {available.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                disabled={locked}
                onClick={() => onChange([...sequence, o.id])}
                className="flex min-h-14 flex-col items-center rounded-[14px] border-2 border-border bg-card px-4 py-1 hover:border-foreground/40 disabled:opacity-50"
                aria-label={translate("Add {{label}}", { label: o.label })}
              >
                <span lang="ar" className="arabic-learning">
                  {o.arabic}
                </span>
                <span dir="ltr" className="text-[12px] text-muted-foreground">
                  {o.translit}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Completion({
  practice,
  progress,
  lesson,
  learnerId,
  onReview,
}: {
  practice: Practice;
  progress: PracticeProgress;
  lesson?: Lesson;
  learnerId: string;
  onReview: () => void;
}) {
  const { t: translate } = useTranslation();
  const ref = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => ref.current?.focus(), []);
  const answers = practice.questions.map((q) => progress.answers[q.id]).filter(Boolean);
  const independent = answers.filter((a) => a.independent).length;
  const withHint = answers.filter((a) => a.status === "correct" && a.hintUsed).length;
  const other = answers.filter((a) => a.status === "correct" && !a.independent && !a.hintUsed).length;
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
      <section className="rise-in flex flex-col gap-4 rounded-[20px] border border-border bg-card p-6 sm:p-8">
        <span className="check-reveal grid size-14 place-items-center rounded-full bg-primary text-white">
          <Check className="size-8" aria-hidden="true" />
        </span>
        <h1 ref={ref} tabIndex={-1} className="font-display text-[30px] font-semibold">
          {translate("Practice complete")}
        </h1>
        <ul className="flex flex-col gap-1 text-[17px]">
          <li>
            {translate("Remembered on your own: {{number}}", { number: independent })}
          </li>
          <li>
            {translate("With a hint: {{number}}", { number: withHint })}
          </li>
          {other ? (
            <li>
              {translate("After another try: {{number}}", { number: other })}
            </li>
          ) : null}
        </ul>
        <p className="text-muted-foreground">{translate("Words you got with a hint or a second try will come back so you can try them on your own.")}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {lesson ? (
            <Link href={`/learn/lessons/${lesson.id}?from=arabic#assignment`} className="inline-flex min-h-12 items-center justify-center rounded-[14px] bg-primary px-6 font-semibold text-white hover:bg-primary-hover">
              {translate("Continue lesson")}
            </Link>
          ) : null}
          <Link href="/learn/arabic" className="inline-flex min-h-12 items-center justify-center rounded-[14px] border-[1.5px] border-foreground/70 px-6 font-semibold hover:bg-background">
            {translate("Back to Arabic")}
          </Link>
          <Button variant="ghost" size="child" onClick={onReview}>
            {translate("Review answers")}
          </Button>
          <Button variant="ghost" size="child" onClick={() => restartPractice(learnerId, practice.id)}>
            <RotateCcw aria-hidden="true" />{" "}{translate("Practice again")}
          </Button>
        </div>
      </section>
    </div>
  );
}

function ReviewAnswers({ practice, progress, onDone }: { practice: Practice; progress: PracticeProgress; onDone: () => void }) {
  const { t: translate } = useTranslation();
  const ref = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => ref.current?.focus(), []);
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5">
      <h1 ref={ref} tabIndex={-1} className="font-display text-[30px] font-semibold">
        {translate("Your answers")}
      </h1>
      <ol className="flex flex-col gap-3">
        {practice.questions.map((q, i) => {
          const a = progress.answers[q.id];
          return (
            <li key={q.id} className="flex flex-col gap-1 rounded-[14px] border border-border bg-card p-4">
              <p className="text-sm text-muted-foreground">{translate("Question {{number}}", { number: i + 1 })}</p>
              <p className="flex flex-wrap items-baseline gap-3">
                <span lang="ar" dir="rtl" className="arabic-learning">
                  {q.arabic}
                </span>
                <span>— {q.meaning}</span>
              </p>
              <p className="text-[15px]">
                {a?.independent ? translate("Remembered on your own") : a?.hintUsed ? translate("Correct with a hint") : a?.status === "correct" ? translate("Correct after another try") : translate("Not answered")}
                {a ? ` · ${translate(a.tries === 1 ? "1 check" : "{{number}} checks", { number: a.tries })}` : ""}
              </p>
            </li>
          );
        })}
      </ol>
      <Button size="child" className="self-start" onClick={onDone}>
        {translate("Back to summary")}
      </Button>
    </div>
  );
}
