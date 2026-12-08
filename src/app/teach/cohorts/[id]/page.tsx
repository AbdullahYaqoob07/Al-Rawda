"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { sessionLabel } from "@/components/shared/schedule-list";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Dialog, DialogContent, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/index";
import { setLessonSession } from "@/lib/actions";
import { cohortToday, formatSession, isValidYmd } from "@/lib/dates";
import { progressOf, publishedLessons, quranReviews, vocabCounts } from "@/lib/selectors";
import { ApiError } from "@/lib/store";
import type { Lesson, SessionState } from "@/lib/types";

export default function CohortDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const cohort = state.cohorts.find((c) => c.id === id);
  const { values, set } = useUrlFilters(["tab", "q"] as const, `alr:teach-cohort-${id}`);
  const [editing, setEditing] = React.useState<Lesson | null>(null);
  const today = cohortToday();
  useDocumentTitle(cohort ? cohort.name : "Cohort not found");
  if (!cohort) {
    return (
      <AccessScreen tone="missing" title="Cohort not found" actions={<LinkButton href="/teach/cohorts">All cohorts</LinkButton>}>
        <p>The link may be out of date.</p>
      </AccessScreen>
    );
  }
  const roster = state.enrollments
    .filter((e) => e.cohortId === cohort.id && e.status === "confirmed")
    .map((e) => state.learners.find((l) => l.id === e.learnerId)!)
    .filter((l) => !values.q || l.displayName.toLowerCase().includes(values.q.toLowerCase()));
  const lessons = publishedLessons(state, cohort.id);

  return (
    <>
      <Link href="/teach/cohorts" className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        ← All cohorts
      </Link>
      <PageHeading eyebrow="Cohort" description={cohort.schedule}>
        {cohort.name}
      </PageHeading>
      <Tabs value={values.tab || "roster"} onValueChange={(v) => set("tab", v === "roster" ? "" : v)}>
        <TabsList aria-label="Cohort views">
          <TabsTrigger value="roster">Roster</TabsTrigger>
          <TabsTrigger value="timetable">Timetable</TabsTrigger>
        </TabsList>
        <TabsContent value="roster" className="flex flex-col gap-4">
          <Field className="max-w-sm">
            <FieldLabel htmlFor="roster-q">Search learners</FieldLabel>
            <Input id="roster-q" type="search" value={values.q} onChange={(e) => set("q", e.target.value)} />
          </Field>
          {roster.length === 0 ? (
            <p className="text-muted-foreground">No confirmed learners{values.q ? " match this search" : " yet"}.</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {roster.map((l) => {
                const p = progressOf(state, l.id);
                const v = vocabCounts(p);
                const q = quranReviews(state, l.id);
                return (
                  <li key={l.id}>
                    <Link href={`/teach/cohorts/${cohort.id}/learners/${l.id}`} className="flex flex-col gap-1 rounded-[14px] border border-border bg-card p-4 hover:border-foreground/50">
                      <span className="font-semibold">{l.displayName}</span>
                      <span className="text-[15px] text-muted-foreground">
                        {v.practised} words practised · {v.independent} independent · {q.count} reading reviews
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="timetable" className="flex flex-col gap-3">
          <p className="text-[15px] text-muted-foreground">Update a session to open the join window, reschedule or cancel. Learners and families see the change straight away.</p>
          <ul className="flex flex-col gap-3">
            {lessons.map((l) => {
              const s = sessionLabel(l, today);
              return (
                <li key={l.id} className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold">
                      <span className="me-2 text-sm uppercase tracking-wider text-russet">{l.track === "arabic" ? "Arabic" : "Qur’an"}</span>
                      {l.title}
                    </p>
                    <p className="text-[15px] text-muted-foreground">{formatSession(l.date, l.time)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={s.tone}>{s.text}</Badge>
                    <Button size="sm" variant="secondary" onClick={() => setEditing(l)}>
                      Update session<span className="sr-only">: {l.title}</span>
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
  const [state, setState] = React.useState<SessionState>(lesson.session);
  const [date, setDate] = React.useState(lesson.date);
  const [time, setTime] = React.useState(lesson.time);
  const [err, setErr] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (state === "rescheduled" && (!isValidYmd(date) || !/^\d{2}:\d{2}$/.test(time))) {
      setErr("Enter the new date as YYYY-MM-DD and the time as HH:MM.");
      return;
    }
    setPending(true);
    try {
      await setLessonSession(lesson.id, state, state === "rescheduled" ? { date, time } : undefined);
      onClose();
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : "Couldn’t update. Try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Update session" description={`${lesson.title} · ${formatSession(lesson.date, lesson.time)}`}>
        <form onSubmit={save} className="flex flex-col gap-4" noValidate>
          {err ? <Alert tone="error">{err}</Alert> : null}
          <Field>
            <FieldLabel htmlFor="sess-state">Session state</FieldLabel>
            <NativeSelect id="sess-state" value={state} onChange={(e) => setState(e.target.value as SessionState)}>
              <option value="scheduled">Upcoming (join opens 10 min before)</option>
              <option value="open">Join window open now</option>
              <option value="completed">Completed</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="cancelled">Cancelled</option>
            </NativeSelect>
          </Field>
          {state === "rescheduled" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="sess-date">New date</FieldLabel>
                <Input id="sess-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-describedby="sess-date-help" />
                <FieldDescription id="sess-date-help">YYYY-MM-DD, cohort time (ET)</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="sess-time">New time</FieldLabel>
                <Input id="sess-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                <FieldError>{null}</FieldError>
              </Field>
            </div>
          ) : null}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" pending={pending} pendingLabel="Saving…">
              Save session
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
