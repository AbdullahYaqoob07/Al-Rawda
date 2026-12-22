"use client";

import { NeedsCohort } from "@/components/teach/needs-cohort";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { BookOpenText, ChevronLeft, ChevronRight, Plus } from "@/components/ui/icons";
import { useTeacher } from "@/components/shell/guard";
import { LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/misc";
import { addDays, cohortToday, dayOfWeek, formatYmd } from "@/lib/dates";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

function storyStatus(s: Story, today: string) {
  if (s.status === "scheduled" && s.date && s.date <= today) return { t: "Live", tone: "positive" as const };
  if (s.status === "scheduled") return { t: "Scheduled", tone: "russet" as const };
  if (s.status === "reviewed") return { t: "Reviewed", tone: "warning" as const };
  return { t: "Draft", tone: "neutral" as const };
}

export default function TeacherStoriesPage() {
  return (
    <NeedsCohort title="Stories">
      <TeacherStories />
    </NeedsCohort>
  );
}

function TeacherStories() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Stories");
  const { state } = useTeacher();
  const today = cohortToday();
  const { values, set, reset, active } = useUrlFilters(["view", "cohort", "status", "month"] as const, "alr:teach-stories");
  const cohortId = values.cohort || state.cohorts[0].id;
  const cohort = state.cohorts.find((c) => c.id === cohortId)!;
  const stories = state.stories.filter((s) => s.cohortId === cohortId);
  const filtered = stories.filter((s) => {
    if (!values.status) return true;
    if (values.status === "live") return s.status === "scheduled" && !!s.date && s.date <= today;
    if (values.status === "scheduled") return s.status === "scheduled" && (!s.date || s.date > today);
    return s.status === values.status;
  });
  const byDate = new Map(stories.filter((s) => s.date && s.status !== "draft").map((s) => [s.date!, s]));
  const unscheduled = filtered.filter((s) => !s.date || s.status === "draft");

  // Agenda: every pilot day with its story or a visible gap.
  const days: string[] = [];
  for (let d = cohort.startDate; d <= cohort.endDate; d = addDays(d, 1)) days.push(d);

  // Calendar month
  const month = /^\d{4}-\d{2}$/.test(values.month) ? values.month : today.slice(0, 7);
  const first = `${month}-01`;
  const lead = (dayOfWeek(first) + 6) % 7; // Monday first
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = first; d.slice(0, 7) === month; d = addDays(d, 1)) cells.push(d);
  const prevMonth = addDays(first, -1).slice(0, 7);
  const nextMonth = addDays(first, 32).slice(0, 7);

  return (
    <>
      <PageHeading
        eyebrow={translate("Teacher")}
        description={translate("One story per day. Today is {{date}}.", { date: formatYmd(today) })}
        actions={
          <LinkButton href={`/teach/stories/new?cohort=${cohortId}`}>
            <Plus aria-hidden="true" />{" "}{translate("New story")}
          </LinkButton>
        }
      >
        {translate("Stories")}
      </PageHeading>
      <div className="grid gap-4 rounded-[16px] border border-border bg-card p-4 sm:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="s-cohort">{translate("Cohort")}</FieldLabel>
          <NativeSelect id="s-cohort" value={cohortId} onChange={(e) => set("cohort", e.target.value === state.cohorts[0].id ? "" : e.target.value)}>
            {state.cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="s-status">{translate("Status")}</FieldLabel>
          <NativeSelect id="s-status" value={values.status || "all"} onChange={(e) => set("status", e.target.value)}>
            <option value="all">{translate("All")}</option>
            <option value="draft">{translate("Draft")}</option>
            <option value="reviewed">{translate("Reviewed")}</option>
            <option value="scheduled">{translate("Scheduled (upcoming)")}</option>
            <option value="live">{translate("Live")}</option>
          </NativeSelect>
        </Field>
        {active ? (
          <Button variant="ghost" className="self-end" onClick={reset}>
            {translate("Reset filters")}
          </Button>
        ) : null}
      </div>

      <Tabs value={values.view || "agenda"} onValueChange={(v) => set("view", v === "agenda" ? "" : v)}>
        <TabsList aria-label={translate("Story views")}>
          <TabsTrigger value="agenda">{translate("Agenda")}</TabsTrigger>
          <TabsTrigger value="calendar">{translate("Calendar")}</TabsTrigger>
        </TabsList>
        <TabsContent value="agenda">
          <ol className="flex flex-col gap-2">
            {days.map((d) => {
              const s = byDate.get(d);
              const show = !values.status || (s && filtered.includes(s));
              if (!show) return null;
              const st = s ? storyStatus(s, today) : null;
              return (
                <li key={d} className={cn("flex flex-col gap-2 rounded-[14px] border bg-card p-4 sm:flex-row sm:items-center sm:justify-between", d === today ? "border-primary" : "border-border")}>
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">
                      {formatYmd(d, { weekday: "short", month: "short", day: "numeric" })}
                      {d === today ? translate(" · Today") : ""}
                    </p>
                    {s ? (
                      <Link href={`/teach/stories/${s.id}`} className="font-semibold text-primary underline underline-offset-4">
                        {s.title}
                      </Link>
                    ) : (
                      <p className="font-semibold text-warning-fg">{translate("Gap · no story scheduled")}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {st ? <Badge tone={st.tone}>{translate(st.t)}</Badge> : null}
                    {s ? (
                      <Link href={`/teach/stories/${s.id}/preview`} className="inline-flex min-h-11 items-center text-[15px] underline underline-offset-4">
                        {translate("Preview")}<span className="sr-only"> {s.title}</span>
                      </Link>
                    ) : (
                      <Link href={`/teach/stories/new?cohort=${cohortId}&date=${d}`} className="inline-flex min-h-11 items-center text-[15px] font-medium text-primary underline underline-offset-4">
                        {translate("Fill this day")}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </TabsContent>
        <TabsContent value="calendar">
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={() => set("month", prevMonth)} aria-label={translate("Previous month")}>
              <ChevronLeft aria-hidden="true" /> {formatYmd(`${prevMonth}-01`, { month: "short" })}
            </Button>
            <h2 className="font-display text-xl font-semibold">{formatYmd(first, { month: "long", year: "numeric" })}</h2>
            <Button variant="ghost" size="sm" onClick={() => set("month", nextMonth)} aria-label={translate("Next month")}>
              {formatYmd(`${nextMonth}-01`, { month: "short" })} <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <div role="grid" aria-label={translate("Story calendar, {{month}}", { month: formatYmd(first, { month: "long", year: "numeric" }) })} className="mt-3 grid grid-cols-7 gap-1 text-sm">
            {/* 1 January 2024 was a Monday. */}
            {Array.from({ length: 7 }, (_, i) => `2024-01-0${i + 1}`).map((d) => (
              <div key={d} role="columnheader" className="p-1 text-center font-semibold text-muted-foreground">
                <span className="sm:hidden">{formatYmd(d, { weekday: "narrow" })}</span>
                <span className="hidden sm:inline">{formatYmd(d, { weekday: "short" })}</span>
              </div>
            ))}
            {cells.map((d, i) => {
              if (!d) return <div key={`e${i}`} role="gridcell" />;
              const s = byDate.get(d);
              const inPilot = d >= cohort.startDate && d <= cohort.endDate;
              return (
                <div
                  key={d}
                  role="gridcell"
                  className={cn(
                    "relative flex min-h-16 min-w-0 flex-col gap-1 overflow-hidden rounded-[10px] border p-1.5 sm:min-h-24",
                    d === today ? "border-primary" : "border-border",
                    inPilot ? "bg-card" : "bg-transparent opacity-60",
                  )}
                >
                  <span className="font-semibold">{Number(d.slice(8))}</span>
                  {s ? (
                    <Link href={`/teach/stories/${s.id}`} className="text-primary after:absolute after:inset-0 after:rounded-[9px] sm:text-[13px] sm:leading-tight sm:underline" title={s.title}>
                      {/* Seven columns leave no room for titles on a phone: the whole day is the link instead. */}
                      <BookOpenText className="size-5 sm:hidden" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only sm:line-clamp-3 sm:wrap-anywhere">{s.title}</span>
                    </Link>
                  ) : inPilot ? (
                    <Link href={`/teach/stories/new?cohort=${cohortId}&date=${d}`} className="text-[12px] font-semibold text-warning-fg underline after:absolute after:inset-0 after:rounded-[9px]">
                      {translate("Gap")}
                    </Link>
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground sm:hidden">
            <BookOpenText className="size-4 text-primary" aria-hidden="true" /> {translate("Story scheduled. Tap a day to open it, or use Agenda to read the titles.")}
          </p>
        </TabsContent>
      </Tabs>

      <section aria-labelledby="unsched-h" className="flex flex-col gap-3">
        <h2 id="unsched-h" className="font-display text-xl font-semibold">
          {translate("Drafts and unscheduled")}
        </h2>
        {unscheduled.length === 0 ? (
          <p className="text-muted-foreground">{translate("No drafts.")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {unscheduled.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-card p-4">
                <Link href={`/teach/stories/${s.id}`} className="font-semibold text-primary underline underline-offset-4">
                  {s.title}
                </Link>
                <Badge tone="neutral">{translate("Draft")}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
