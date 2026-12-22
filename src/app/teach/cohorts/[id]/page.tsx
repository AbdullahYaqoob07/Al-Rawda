"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, MonitorPlay, Video } from "@/components/ui/icons";
import { toast } from "sonner";
import { useTeacher } from "@/components/shell/guard";
import { GradeBadge, formatPct } from "@/components/grades/grade-ui";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { sessionLabel } from "@/components/shared/schedule-list";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, NativeSelect } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Dialog, DialogContent, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/index";
import { normalizeMeetLink, setLessonMeetLink, setLessonSession } from "@/lib/actions";
import { cohortToday, formatSession, isValidYmd } from "@/lib/dates";
import { attendance, reportsFor, standing } from "@/lib/grades";
import { joinInfo } from "@/lib/schedule";
import { progressOf, publishedLessons, quranReviews, vocabCounts } from "@/lib/selectors";
import { useNow } from "@/lib/use-now";
import { ApiError } from "@/lib/store";
import type { Lesson, SessionState } from "@/lib/types";

export default function CohortDetailPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const cohort = state.cohorts.find((c) => c.id === id);
  const { values, set } = useUrlFilters(["tab", "q"] as const, `alr:teach-cohort-${id}`);
  const [editing, setEditing] = React.useState<Lesson | null>(null);
  const today = cohortToday();
  const now = useNow(30_000);
  useDocumentTitle(cohort ? cohort.name : "Cohort not found");
  if (!cohort) {
    return (
      <AccessScreen tone="missing" title={translate("Cohort not found")} actions={<LinkButton href="/teach/cohorts">{translate("All cohorts")}</LinkButton>}>
        <p>{translate("The link may be out of date.")}</p>
      </AccessScreen>
    );
  }
  const roster = state.enrollments
    .filter((e) => e.cohortId === cohort.id && e.status === "confirmed")
    .map((e) => state.learners.find((l) => l.id === e.learnerId)!)
    .filter((l) => !values.q || l.displayName.toLowerCase().includes(values.q.toLowerCase()));
  const allRoster = state.enrollments
    .filter((e) => e.cohortId === cohort.id && e.status === "confirmed")
    .map((e) => state.learners.find((l) => l.id === e.learnerId)!);
  const lessons = publishedLessons(state, cohort.id);
  const nextUp = lessons.find((l) => {
    const st = joinInfo(l, now).status;
    return st === "upcoming" || st === "joinable" || st === "live";
  });

  async function startClass(l: Lesson) {
    const win = window.open(l.meetingUrl, "_blank");
    if (win) win.opener = null;
    try {
      if (l.session !== "open") await setLessonSession(l.id, "open");
      toast.success(translate("Class started. Students can join now."));
    } catch (e) {
      toast.error(e instanceof ApiError ? translate(e.message) : translate("Couldn’t open the class for students. Try again."));
    }
  }

  return (
    <>
      <Link href="/teach/cohorts" className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        {translate("← All cohorts")}
      </Link>
      <PageHeading eyebrow={translate("Cohort")} description={cohort.schedule}>
        {cohort.name}
      </PageHeading>
      <Tabs value={values.tab || "roster"} onValueChange={(v) => set("tab", v === "roster" ? "" : v)}>
        <TabsList aria-label={translate("Cohort views")}>
          <TabsTrigger value="roster">{translate("Roster")}</TabsTrigger>
          <TabsTrigger value="gradebook">{translate("Gradebook")}</TabsTrigger>
          <TabsTrigger value="timetable">{translate("Timetable")}</TabsTrigger>
        </TabsList>
        <TabsContent value="roster" className="flex flex-col gap-4">
          <Field className="max-w-sm">
            <FieldLabel htmlFor="roster-q">{translate("Search learners")}</FieldLabel>
            <Input id="roster-q" type="search" value={values.q} onChange={(e) => set("q", e.target.value)} />
          </Field>
          {roster.length === 0 ? (
            <p className="text-muted-foreground">{translate(values.q ? "No confirmed learners match this search." : "No confirmed learners yet.")}</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {roster.map((l) => {
                const p = progressOf(state, l.id);
                const v = vocabCounts(p);
                const q = quranReviews(state, l.id);
                return (
                  <li key={l.id}>
                    <Link href={`/teach/cohorts/${cohort.id}/learners/${l.id}`} className="lift flex flex-col gap-1 rounded-[14px] border border-border bg-card p-4 hover:border-foreground/50">
                      <span className="flex items-center justify-between gap-2 font-semibold">
                        {l.displayName}
                        <GradeBadge pct={standing(state, l.id).overall} size="sm" showLabel={false} />
                      </span>
                      <span className="text-[15px] text-muted-foreground">
                        {translate("{{practised}} words practiced · {{independent}} without help · {{number}} reading assessments", { practised: v.practised, independent: v.independent, number: q.count })}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="gradebook" className="flex flex-col gap-3">
          <p className="text-[15px] text-muted-foreground">{translate("Running grades for every confirmed student. Open a student to add marks or publish their weekly report.")}</p>
          <div className="relative overflow-x-auto rounded-[16px] border border-border bg-card">
            <table role="table" className="stack-table w-full text-[15px]">
              <caption className="sr-only">{translate("Gradebook for {{name}}", { name: cohort.name })}</caption>
              <thead role="rowgroup" className="bg-muted/50 text-start text-[12.5px] uppercase tracking-wider text-muted-foreground">
                <tr role="row">
                  <th role="columnheader" scope="col" className="px-3 py-3 lg:px-4 font-semibold">{translate("Student")}</th>
                  <th role="columnheader" scope="col" className="px-3 py-3 lg:px-4 font-semibold">{translate("Arabic")}</th>
                  <th role="columnheader" scope="col" className="px-3 py-3 lg:px-4 font-semibold">{translate("Qur’an")}</th>
                  <th role="columnheader" scope="col" className="px-3 py-3 lg:px-4 font-semibold">{translate("Overall")}</th>
                  <th role="columnheader" scope="col" className="px-3 py-3 lg:px-4 font-semibold">{translate("Attendance")}</th>
                  <th role="columnheader" scope="col" className="px-3 py-3 lg:px-4 font-semibold">{translate("Latest report")}</th>
                  <th role="columnheader" scope="col" className="px-3 py-3 lg:px-4"><span className="sr-only">{translate("Open", { context: "action" })}</span></th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {allRoster.map((l) => {
                  const st = standing(state, l.id);
                  const att = attendance(state, l.id, cohort.id, today);
                  const rep = reportsFor(state, l.id)[0];
                  return (
                    <tr role="row" key={l.id} className="border-t border-border transition-colors hover:bg-background/40">
                      <th role="rowheader" scope="row" className="px-3 py-3 lg:px-4 text-start font-semibold">{l.displayName}</th>
                      {[st.arabic.pct, st.quran.pct, st.overall].map((v, i) => (
                        <td role="cell" key={i} data-label={translate(["Arabic", "Qur’an", "Overall"][i])} className="px-3 py-3 lg:px-4">
                          <span className="flex items-center gap-2">
                            <span className="w-11 tabular-nums">{formatPct(v)}</span>
                            <GradeBadge pct={v} size="sm" showLabel={false} />
                          </span>
                        </td>
                      ))}
                      <td role="cell" data-label={translate("Attendance")} className="px-3 py-3 lg:px-4 tabular-nums">{att.attended}/{att.total}</td>
                      <td role="cell" data-label={translate("Latest report")} className="px-3 py-3 lg:px-4">{rep ? <Badge tone="positive">{translate("Week")}{" "}{rep.week}</Badge> : <Badge tone="outline">{translate("None yet")}</Badge>}</td>
                      <td role="cell" className="px-3 py-3 lg:px-4 text-end">
                        <Link href={`/teach/cohorts/${cohort.id}/learners/${l.id}`} className="inline-flex min-h-10 items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline">
                          {translate("Open", { context: "action" })}<span className="sr-only"> {l.displayName}</span> <ArrowRight className="directional-icon size-4" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="timetable" className="flex flex-col gap-3">
          <p className="text-[15px] text-muted-foreground">
            {translate("Set the Google Meet link for each class. Students never see the link: they press Join class, which unlocks 10 minutes before the start or as soon as you start the class.")}
          </p>
          <ul className="stagger flex flex-col gap-3">
            {lessons.map((l) => {
              const s = sessionLabel(l, today, now);
              const joined = state.joins.filter((j) => j.lessonId === l.id).length;
              const st = joinInfo(l, now).status;
              return (
                <li key={l.id} className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      <span className="me-2 text-sm uppercase tracking-wider text-russet">{l.track === "arabic" ? translate("Arabic") : translate("Qur’an")}</span>
                      {l.title}
                    </p>
                    <p className="text-[15px] text-muted-foreground">{formatSession(l.date, l.time)}</p>
                    <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13.5px] text-muted-foreground">
                      <MonitorPlay className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{l.meetingUrl.replace("https://", "")}</span>
                      {joined ? <span className="shrink-0">{translate("· {{joined}} joined", { joined })}</span> : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={s.tone}>{translate(s.text)}</Badge>
                    {l.id === nextUp?.id && st !== "live" ? (
                      <Button size="sm" onClick={() => startClass(l)}>
                        <Video aria-hidden="true" />{" "}{translate("Start class")}<span className="sr-only">: {l.title}</span>
                      </Button>
                    ) : st === "live" ? (
                      <Button size="sm" onClick={() => startClass(l)}>
                        <Video aria-hidden="true" />{" "}{translate("Open Meet")}<span className="sr-only">: {l.title}</span>
                      </Button>
                    ) : null}
                    <Button size="sm" variant="secondary" onClick={() => setEditing(l)}>
                      {translate("Edit class")}<span className="sr-only">: {l.title}</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </TabsContent>
      </Tabs>
      {editing ? <SessionDialog lesson={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

function SessionDialog({ lesson, onClose }: { lesson: Lesson; onClose: () => void }) {
  const { t: translate } = useTranslation();
  const [state, setState] = React.useState<SessionState>(lesson.session);
  const [date, setDate] = React.useState(lesson.date);
  const [time, setTime] = React.useState(lesson.time);
  const [meet, setMeet] = React.useState(lesson.meetingUrl);
  const [applyAll, setApplyAll] = React.useState(false);
  const [meetErr, setMeetErr] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const trackName = translate(lesson.track === "arabic" ? "Arabic" : "Qur’an");
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const url = normalizeMeetLink(meet);
    if (!url) {
      setMeetErr(translate("Paste a Google Meet link, for example https://meet.google.com/abc-defg-hij."));
      return;
    }
    setMeetErr(null);
    if (state === "rescheduled" && (!isValidYmd(date) || !/^\d{2}:\d{2}$/.test(time))) {
      setErr(translate("Enter the new date as YYYY-MM-DD and the time as HH:MM."));
      return;
    }
    setPending(true);
    try {
      if (url !== lesson.meetingUrl || applyAll) {
        const n = await setLessonMeetLink(lesson.id, url, applyAll);
        if (applyAll) toast.success(translate(n === 1 ? "Meet link saved for 1 {{track}} class" : "Meet link saved for {{number}} {{track}} classes", { number: n, track: trackName }));
      }
      // Fixing the Meet link of a moved class must not record another move.
      const moved = state === "rescheduled" && (date !== lesson.date || time !== lesson.time);
      if (state !== lesson.session || moved) {
        await setLessonSession(lesson.id, state, state === "rescheduled" ? { date, time } : undefined);
      }
      toast.success(translate("Class updated"));
      onClose();
    } catch (ex) {
      setErr(ex instanceof ApiError ? translate(ex.message) : translate("Couldn’t update. Try again."));
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={translate("Edit class")} description={`${lesson.title} · ${formatSession(lesson.date, lesson.time)}`}>
        <form onSubmit={save} className="flex flex-col gap-4" noValidate>
          {err ? <Alert tone="error">{err}</Alert> : null}
          <Field>
            <FieldLabel htmlFor="sess-meet" required>{translate("Google Meet link")}</FieldLabel>
            <Input
              id="sess-meet"
              type="url"
              inputMode="url"
              value={meet}
              onChange={(e) => setMeet(e.target.value)}
              placeholder="https://meet.google.com/abc-defg-hij"
              aria-invalid={meetErr ? true : undefined}
              aria-describedby="sess-meet-help sess-meet-err"
            />
            <FieldDescription id="sess-meet-help">{translate("Students join with the Join class button and never see this link.")}</FieldDescription>
            <FieldError id="sess-meet-err">{meetErr}</FieldError>
          </Field>
          <label className="flex items-start gap-3 text-[15px]">
            <Checkbox checked={applyAll} onChange={(e) => setApplyAll(e.target.checked)} />
            <span>{translate("Use this link for every upcoming {{trackName}} class in this cohort", { trackName })}</span>
          </label>
          <Field>
            <FieldLabel htmlFor="sess-state">{translate("Status")}</FieldLabel>
            <NativeSelect id="sess-state" value={state} onChange={(e) => setState(e.target.value as SessionState)}>
              <option value="scheduled">{translate("Scheduled (Join class unlocks 10 min before)")}</option>
              <option value="open">{translate("Started (students can join now)")}</option>
              <option value="completed">{translate("Completed")}</option>
              <option value="rescheduled">{translate("Rescheduled")}</option>
              <option value="cancelled">{translate("Cancelled")}</option>
            </NativeSelect>
          </Field>
          {state === "rescheduled" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="sess-date">{translate("New date")}</FieldLabel>
                <Input id="sess-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-describedby="sess-date-help" />
                <FieldDescription id="sess-date-help">{translate("YYYY-MM-DD, cohort time (ET)")}</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="sess-time">{translate("New time")}</FieldLabel>
                <Input id="sess-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                <FieldError>{null}</FieldError>
              </Field>
            </div>
          ) : null}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              {translate("Cancel")}
            </Button>
            <Button type="submit" pending={pending} pendingLabel={translate("Saving…")}>
              {translate("Save class")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
