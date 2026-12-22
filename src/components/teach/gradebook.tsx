"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { toast } from "sonner";
import { Pencil, Trash2 } from "@/components/ui/icons";
import { GradeBadge } from "@/components/grades/grade-ui";
import { ArabicAware } from "@/components/learn/lesson-view";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/overlays";
import { deleteMark, publishReport, saveMark } from "@/lib/actions";
import { formatYmd, isValidYmd } from "@/lib/dates";
import { gradeFor, KIND_LABEL, marksFor, pct, standing, TRACK_LABEL } from "@/lib/grades";
import { publishedLessons } from "@/lib/selectors";
import { ApiError } from "@/lib/store";
import type { AppState, AssessmentKind, Cohort, Learner, Mark, ReportCard, Track } from "@/lib/types";

/* ---------------- Add / edit a mark ---------------- */

interface Draft {
  track: Track;
  kind: AssessmentKind;
  lessonId: string;
  title: string;
  week: string;
  date: string;
  score: string;
  outOf: string;
  comment: string;
}

export function MarkDialog({
  state,
  learner,
  cohort,
  teacher,
  mark,
  today,
  open,
  onOpenChange,
}: {
  state: AppState;
  learner: Learner;
  cohort: Cohort;
  teacher: string;
  mark?: Mark;
  today: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { t: translate } = useTranslation();
  const lessons = publishedLessons(state, cohort.id).filter((l) => l.date <= today);
  const initial: Draft = mark
    ? {
        track: mark.track,
        kind: mark.kind,
        lessonId: mark.source?.lessonId ?? "",
        title: mark.title,
        week: String(mark.week),
        date: mark.date,
        score: String(mark.score),
        outOf: String(mark.outOf),
        comment: mark.comment ?? "",
      }
    : { track: "quran", kind: "recitation", lessonId: "", title: "", week: "", date: today, score: "", outOf: "10", comment: "" };
  const [d, setD] = React.useState<Draft>(initial);
  const [errors, setErrors] = React.useState<Partial<Record<keyof Draft, string>>>({});
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const up = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));

  function pickLesson(id: string) {
    const l = lessons.find((x) => x.id === id);
    if (!l) return up({ lessonId: "" });
    up({
      lessonId: id,
      track: l.track,
      week: String(l.week),
      date: l.date,
      title: d.title || (d.kind === "participation" ? `${TRACK_LABEL[l.track]} class, week ${l.week}` : l.title),
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    const score = Number(d.score);
    const outOf = Number(d.outOf);
    if (d.title.trim().length < 3) errs.title = "Name what was assessed (3 characters or more).";
    if (!/^\d+$/.test(d.week) || Number(d.week) < 1 || Number(d.week) > 4) errs.week = "Week 1 to 4.";
    if (!isValidYmd(d.date)) errs.date = "Enter the date as YYYY-MM-DD.";
    if (!(outOf > 0)) errs.outOf = "Out of must be more than 0.";
    if (d.score.trim() === "" || isNaN(score) || score < 0 || score > outOf) errs.score = outOf > 0 ? translate("Enter a mark from 0 to {{total}}.", { total: outOf }) : translate("Enter a mark from 0 to the total.");
    if (d.kind === "participation" && !d.lessonId) errs.lessonId = "Choose the class this participation mark is for.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setPending(true);
    setServerError(null);
    try {
      await saveMark(
        { id: mark?.id, learnerId: learner.id, track: d.track, kind: d.kind, title: d.title, week: Number(d.week), date: d.date, score, outOf, comment: d.comment, lessonId: d.lessonId || undefined },
        teacher,
      );
      toast.success(mark ? translate("Mark updated") : translate("Mark added for {{displayName}}", { displayName: learner.displayName }));
      onOpenChange(false);
    } catch (ex) {
      setServerError(ex instanceof ApiError ? translate(ex.message) : translate("The mark wasn’t saved. Try again."));
    } finally {
      setPending(false);
    }
  }

  const preview = Number(d.outOf) > 0 && d.score !== "" && !isNaN(Number(d.score)) ? (Number(d.score) / Number(d.outOf)) * 100 : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={mark ? translate("Edit mark") : translate("Add a mark")} description={`${learner.displayName} · ${cohort.name.split("·")[0].trim()}`} className="max-w-xl">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="mk-kind" required>{translate("Type")}</FieldLabel>
              <NativeSelect id="mk-kind" value={d.kind} onChange={(e) => up({ kind: e.target.value as AssessmentKind })}>
                {(Object.keys(KIND_LABEL) as AssessmentKind[]).map((k) => (
                  <option key={k} value={k}>{translate(KIND_LABEL[k])}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="mk-track" required>{translate("Subject")}</FieldLabel>
              <NativeSelect id="mk-track" value={d.track} onChange={(e) => up({ track: e.target.value as Track })}>
                <option value="arabic">{translate("Arabic")}</option>
                <option value="quran">{translate("Qur’an")}</option>
              </NativeSelect>
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="mk-lesson" required={d.kind === "participation"}>{translate("Class")}</FieldLabel>
            <NativeSelect id="mk-lesson" value={d.lessonId} onChange={(e) => pickLesson(e.target.value)} aria-invalid={errors.lessonId ? true : undefined} aria-describedby="mk-lesson-err">
              <option value="">{translate("Not linked to a class")}</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {translate("Week")}{" "}{l.week} · {translate(TRACK_LABEL[l.track])} · {l.title}
                </option>
              ))}
            </NativeSelect>
            <FieldError id="mk-lesson-err">{errors.lessonId}</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor="mk-title" required>{translate("What was assessed")}</FieldLabel>
            <Input id="mk-title" dir="auto" value={d.title} onChange={(e) => up({ title: e.target.value })} aria-invalid={errors.title ? true : undefined} aria-describedby="mk-title-err" placeholder={translate("For example: Reading Al-Fātiḥa, verses 1–2")} />
            <FieldError id="mk-title-err">{errors.title}</FieldError>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="mk-score" required>{translate("Mark")}</FieldLabel>
              <Input id="mk-score" inputMode="decimal" value={d.score} onChange={(e) => up({ score: e.target.value })} aria-invalid={errors.score ? true : undefined} aria-describedby="mk-score-err" className="tabular-nums" />
              <FieldError id="mk-score-err">{errors.score}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="mk-outof" required>{translate("Out of")}</FieldLabel>
              <Input id="mk-outof" inputMode="numeric" value={d.outOf} onChange={(e) => up({ outOf: e.target.value })} aria-invalid={errors.outOf ? true : undefined} aria-describedby="mk-outof-err" className="tabular-nums" />
              <FieldError id="mk-outof-err">{errors.outOf}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="mk-week" required>{translate("Week")}</FieldLabel>
              <Input id="mk-week" inputMode="numeric" value={d.week} onChange={(e) => up({ week: e.target.value })} aria-invalid={errors.week ? true : undefined} aria-describedby="mk-week-err" />
              <FieldError id="mk-week-err">{errors.week}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="mk-date" required>{translate("Date")}</FieldLabel>
              <Input id="mk-date" type="date" value={d.date} onChange={(e) => up({ date: e.target.value })} aria-invalid={errors.date ? true : undefined} aria-describedby="mk-date-err" />
              <FieldError id="mk-date-err">{errors.date}</FieldError>
            </Field>
          </div>
          <p className="-mt-1 flex min-h-7 items-center gap-2 text-[14px] text-muted-foreground" aria-live="polite">
            {preview !== null && preview >= 0 && preview <= 100 ? (
              <>
                {Math.round(preview)}% <GradeBadge pct={preview} size="sm" />
              </>
            ) : null}
          </p>
          <Field>
            <FieldLabel htmlFor="mk-comment">{translate("Comment for the student and family")}</FieldLabel>
            <Textarea id="mk-comment" dir="auto" rows={3} value={d.comment} onChange={(e) => up({ comment: e.target.value })} />
            <FieldDescription>{translate("Optional. One specific strength or next step reads best.")}</FieldDescription>
          </Field>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>{translate("Cancel")}</Button>
            <Button type="submit" pending={pending} pendingLabel={translate("Saving…")}>{mark ? translate("Save changes") : translate("Add mark")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Publish a weekly report ---------------- */

export function PublishReportDialog({
  state,
  learner,
  cohort,
  teacher,
  defaultWeek,
  open,
  onOpenChange,
}: {
  state: AppState;
  learner: Learner;
  cohort: Cohort;
  teacher: string;
  defaultWeek: number;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { t: translate } = useTranslation();
  const existingFor = (w: number) => state.reports.find((r) => r.learnerId === learner.id && r.week === w);
  const [week, setWeek] = React.useState(defaultWeek);
  const ex = existingFor(week);
  const [c, setC] = React.useState<ReportCard["comments"]>(ex?.comments ?? { arabic: "", quran: "", overall: "" });
  const [err, setErr] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const st = standing(state, learner.id, week);

  function changeWeek(w: number) {
    setWeek(w);
    setC(existingFor(w)?.comments ?? { arabic: "", quran: "", overall: "" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (c.arabic.trim().length < 10 || c.quran.trim().length < 10 || c.overall.trim().length < 10) {
      setErr(translate("Write a comment for Arabic, Qur’an and overall (at least a sentence each)."));
      return;
    }
    if (st.markCount === 0) {
      setErr(translate("There are no marks up to week {{week}} yet. Add marks first so the report has grades.", { week }));
      return;
    }
    setPending(true);
    setErr(null);
    try {
      await publishReport({ learnerId: learner.id, cohortId: cohort.id, week, teacher, comments: { arabic: c.arabic.trim(), quran: c.quran.trim(), overall: c.overall.trim() } });
      toast.success(translate("Week {{week}} report published to {{displayName}} and family", { week, displayName: learner.displayName }));
      onOpenChange(false);
    } catch (ex2) {
      setErr(ex2 instanceof ApiError ? ex2.message : translate("The report wasn’t published. Your comments are still here."));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={ex ? translate("Update weekly report") : translate("Publish weekly report")} description={translate("{{displayName}} · grades are calculated from marks up to the end of the week", { displayName: learner.displayName })} className="max-w-2xl">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {err ? <Alert tone="error">{err}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-[160px_1fr] sm:items-end">
            <Field>
              <FieldLabel htmlFor="rp-week" required>{translate("Week")}</FieldLabel>
              <NativeSelect id="rp-week" value={week} onChange={(e) => changeWeek(Number(e.target.value))}>
                {[1, 2, 3, 4].map((w) => (
                  <option key={w} value={w}>
                    {translate("Week")}{" "}{w}{existingFor(w) ? translate(" (published)") : ""}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <dl className="grid grid-cols-3 gap-3 rounded-[12px] bg-background/70 p-3 text-[14px]">
              {(["arabic", "quran"] as Track[]).map((t) => (
                <div key={t}>
                  <dt className="text-muted-foreground">{translate(TRACK_LABEL[t])}</dt>
                  <dd className="font-semibold tabular-nums">{st[t].pct === null ? "–" : `${Math.round(st[t].pct!)}% · ${gradeFor(st[t].pct!).letter}`}</dd>
                </div>
              ))}
              <div>
                <dt className="text-muted-foreground">{translate("Overall")}</dt>
                <dd className="font-semibold tabular-nums">{st.overall === null ? "–" : `${Math.round(st.overall)}% · ${gradeFor(st.overall).letter}`}</dd>
              </div>
            </dl>
          </div>
          {(
            [
              ["arabic", translate("Arabic comment")],
              ["quran", translate("Qur’an comment")],
              ["overall", translate("Overall comment")],
            ] as const
          ).map(([k, label]) => (
            <Field key={k}>
              <FieldLabel htmlFor={`rp-${k}`} required>{label}</FieldLabel>
              <Textarea id={`rp-${k}`} dir="auto" rows={2} value={c[k]} onChange={(e) => setC((x) => ({ ...x, [k]: e.target.value }))} />
            </Field>
          ))}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>{translate("Cancel")}</Button>
            <Button type="submit" pending={pending} pendingLabel={translate("Publishing…")}>{ex ? translate("Update report") : translate("Publish report")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Marks table (teacher) ---------------- */

export function TeacherMarksTable({ state, learner, onEdit }: { state: AppState; learner: Learner; onEdit: (m: Mark) => void }) {
  const { t: translate } = useTranslation();
  const marks = [...marksFor(state, learner.id)].reverse();
  const [toDelete, setToDelete] = React.useState<Mark | null>(null);
  const [pending, setPending] = React.useState(false);
  if (!marks.length) return <p className="text-muted-foreground">{translate("No marks yet.")}</p>;
  return (
    <>
      <div className="relative overflow-x-auto rounded-[16px] border border-border bg-card">
        <table role="table" className="stack-table w-full text-[14.5px]">
          <caption className="sr-only">{translate("All marks for {{displayName}}", { displayName: learner.displayName })}</caption>
          <thead role="rowgroup" className="bg-muted/50 text-start text-[12.5px] uppercase tracking-wider text-muted-foreground">
            <tr role="row">
              <th role="columnheader" scope="col" className="px-4 py-2.5 font-semibold">{translate("Date")}</th>
              <th role="columnheader" scope="col" className="px-4 py-2.5 font-semibold">{translate("Assessment")}</th>
              <th role="columnheader" scope="col" className="px-4 py-2.5 font-semibold">{translate("Type")}</th>
              <th role="columnheader" scope="col" className="px-4 py-2.5 text-end font-semibold">{translate("Mark")}</th>
              <th role="columnheader" scope="col" className="px-4 py-2.5 font-semibold">{translate("Grade")}</th>
              <th role="columnheader" scope="col" className="px-4 py-2.5"><span className="sr-only">{translate("Actions")}</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {marks.map((m) => (
              <tr role="row" key={m.id} className="border-t border-border align-top transition-colors hover:bg-background/40">
                <td role="cell" className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                  {formatYmd(m.date, { month: "short", day: "numeric" })} · W{m.week}
                </td>
                <td role="cell" className="px-4 py-3">
                  <p className="font-semibold"><ArabicAware text={m.title} /></p>
                  {m.comment ? <p className="mt-0.5 text-[13.5px] text-muted-foreground"><ArabicAware text={m.comment} /></p> : null}
                </td>
                <td role="cell" data-label={translate("Type")} className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1">
                    <span className="font-medium">{translate(TRACK_LABEL[m.track])}</span>
                    <span className="text-[13px] text-muted-foreground">{translate(KIND_LABEL[m.kind])}</span>
                  </div>
                </td>
                <td role="cell" data-label={translate("Mark")} className="px-4 py-3 text-end font-semibold tabular-nums">
                  {m.score}/{m.outOf}
                </td>
                <td role="cell" data-label={translate("Grade")} className="px-4 py-3">
                  <GradeBadge pct={pct(m)} size="sm" showLabel={false} />
                </td>
                <td role="cell" className="px-4 py-3">
                  {m.source?.attemptId || m.source?.practiceId ? (
                    <span className="text-[13px] text-muted-foreground">{m.source.practiceId ? translate("Automatic") : translate("From review")}</span>
                  ) : (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => onEdit(m)} aria-label={translate("Edit mark: {{title}}", { title: m.title })}>
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setToDelete(m)} aria-label={translate("Delete mark: {{title}}", { title: m.title })}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={translate("Delete this mark?")}
        description={toDelete ? `${toDelete.title} · ${toDelete.score}/${toDelete.outOf}` : ""}
        confirmLabel={translate("Delete mark")}
        destructive
        pending={pending}
        pendingLabel={translate("Deleting…")}
        onConfirm={async () => {
          if (!toDelete) return;
          setPending(true);
          try {
            await deleteMark(toDelete.id);
            toast.success(translate("Mark deleted"));
          } finally {
            setPending(false);
            setToDelete(null);
          }
        }}
      >
        <p className="text-[15px]">{translate("The student’s grades and any unpublished report update straight away. Published reports recalculate too.")}</p>
      </ConfirmDialog>
    </>
  );
}
