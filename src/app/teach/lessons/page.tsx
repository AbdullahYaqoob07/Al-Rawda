"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { Plus } from "@/components/ui/icons";
import { useTeacher } from "@/components/shell/guard";
import { EmptyState, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { formatSession } from "@/lib/dates";

export default function LessonsPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Lessons");
  const { state } = useTeacher();
  const { values, set, reset, active } = useUrlFilters(["track", "cohort", "status"] as const, "alr:teach-lessons");
  const rows = state.lessons
    .filter((l) => (!values.track || l.track === values.track) && (!values.cohort || l.cohortId === values.cohort) && (!values.status || l.status === values.status))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  return (
    <>
      <PageHeading
        eyebrow={translate("Teacher")}
        description={translate("Create drafts, preview the learner view, and publish when a lesson is ready.")}
        actions={
          <LinkButton href="/teach/lessons/new">
            <Plus aria-hidden="true" />{" "}{translate("New lesson")}
          </LinkButton>
        }
      >
        {translate("Lessons")}
      </PageHeading>
      <div className="grid gap-4 rounded-[16px] border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field>
          <FieldLabel htmlFor="l-track">{translate("Track")}</FieldLabel>
          <NativeSelect id="l-track" value={values.track || "all"} onChange={(e) => set("track", e.target.value)}>
            <option value="all">{translate("Both tracks")}</option>
            <option value="arabic">{translate("Arabic")}</option>
            <option value="quran">{translate("Qur’an")}</option>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="l-cohort">{translate("Cohort")}</FieldLabel>
          <NativeSelect id="l-cohort" value={values.cohort || "all"} onChange={(e) => set("cohort", e.target.value)}>
            <option value="all">{translate("All cohorts")}</option>
            {state.cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="l-status">{translate("Status")}</FieldLabel>
          <NativeSelect id="l-status" value={values.status || "all"} onChange={(e) => set("status", e.target.value)}>
            <option value="all">{translate("Draft and published")}</option>
            <option value="draft">{translate("Draft")}</option>
            <option value="published">{translate("Published")}</option>
          </NativeSelect>
        </Field>
        {active ? (
          <Button variant="ghost" className="self-end" onClick={reset}>
            {translate("Reset filters")}
          </Button>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <EmptyState title={translate("No lessons match")} action={<Button variant="secondary" onClick={reset}>{translate("Reset filters")}</Button>} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((l) => (
            <li key={l.id} className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">
                  {l.track === "arabic" ? translate("Arabic") : translate("Qur’an")}{" "}{translate("· Week {{week}} ·", { week: l.week })}{" "}{state.cohorts.find((c) => c.id === l.cohortId)?.name.split("·")[0]}
                </p>
                <Link href={`/teach/lessons/${l.id}`} className="font-semibold text-primary underline underline-offset-4">
                  {l.title}
                </Link>
                <p className="text-[15px] text-muted-foreground">{formatSession(l.date, l.time)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone={l.status === "published" ? "positive" : "neutral"}>{l.status === "published" ? translate("Published") : translate("Draft")}</Badge>
                <Link href={`/teach/lessons/${l.id}`} className="inline-flex min-h-11 items-center text-[15px] font-medium underline underline-offset-4">
                  {translate("Edit")}<span className="sr-only"> {l.title}</span>
                </Link>
                <Link href={`/teach/lessons/${l.id}/preview`} className="inline-flex min-h-11 items-center text-[15px] font-medium underline underline-offset-4">
                  {translate("Preview")}<span className="sr-only"> {l.title}</span>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
