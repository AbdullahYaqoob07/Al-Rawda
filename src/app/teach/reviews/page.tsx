"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useTeacher } from "@/components/shell/guard";
import { EmptyState, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { ReviewDetail } from "@/components/teach/review-detail";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

export default function ReviewQueuePage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Reviews");
  const { state, teacher } = useTeacher();
  const { values, set, setMany, reset } = useUrlFilters(["status", "track", "attempt"] as const, "alr:teach-reviews");
  const status = values.status || "submitted";
  // The attempt being answered stays on screen after sending, so the confirmation is seen.
  const [answered, setAnswered] = React.useState("");
  const active = !!(values.status || values.track);
  const matching = state.attempts
    .filter((a) => (status === "all" ? true : a.status === status))
    .filter((a) => !values.track || state.assignments.find((s) => s.id === a.assignmentId)?.track === values.track)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  const selected = state.attempts.find((a) => a.id === (values.attempt || answered)) ?? matching[0];
  const list = !selected || matching.includes(selected) ? matching : [selected, ...matching];
  const waiting = state.attempts.filter((a) => a.status === "submitted");
  const nextWaiting = waiting.find((a) => a.id !== selected?.id);

  function filter(patch: Parameters<typeof setMany>[0]) {
    setAnswered("");
    setMany({ ...patch, attempt: "" });
  }
  function resetFilters() {
    setAnswered("");
    reset();
  }

  return (
    <>
      <PageHeading eyebrow={translate("Teacher")} description={translate("Open an attempt, read the response, and write one next step. Feedback appears in the learner’s classroom.")}>
        {translate("Reviews")}
      </PageHeading>
      <div className="grid gap-4 rounded-[16px] border border-border bg-card p-4 sm:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="r-status">{translate("Status")}</FieldLabel>
          <NativeSelect id="r-status" value={status} onChange={(e) => filter({ status: e.target.value === "submitted" ? "" : e.target.value })}>
            <option value="submitted">{translate("Waiting for feedback ({{number}})", { number: waiting.length })}</option>
            <option value="reviewed">{translate("Feedback sent")}</option>
            <option value="all">{translate("All")}</option>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="r-track">{translate("Track")}</FieldLabel>
          <NativeSelect id="r-track" value={values.track || "all"} onChange={(e) => filter({ track: e.target.value })}>
            <option value="all">{translate("Both tracks")}</option>
            <option value="arabic">{translate("Arabic")}</option>
            <option value="quran">{translate("Qur’an")}</option>
          </NativeSelect>
        </Field>
        {active ? (
          <Button variant="ghost" className="self-end" onClick={resetFilters}>
            {translate("Reset filters")}
          </Button>
        ) : null}
      </div>

      {list.length === 0 ? (
        <EmptyState title={status === "submitted" ? translate("Nothing waiting for feedback") : translate("No attempts match")} action={active ? <Button variant="secondary" onClick={resetFilters}>{translate("Reset filters")}</Button> : undefined}>
          {status === "submitted" ? translate("New submissions appear here as learners send them.") : translate("Try another filter.")}
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <ul className="flex flex-col gap-2" aria-label={translate("Attempts")}>
            {list.map((a) => {
              const l = state.learners.find((x) => x.id === a.learnerId);
              const asg = state.assignments.find((x) => x.id === a.assignmentId);
              const isSel = selected?.id === a.id;
              return (
                <li key={a.id}>
                  {/* Desktop: select into the detail column. Mobile: separate route. */}
                  <button
                    type="button"
                    onClick={() => set("attempt", a.id)}
                    aria-current={isSel ? "true" : undefined}
                    className={cn("hidden w-full flex-col gap-1 rounded-[14px] border bg-card p-4 text-start lg:flex", isSel ? "border-primary ring-1 ring-primary" : "border-border hover:border-foreground/50")}
                  >
                    <ItemBody name={l?.displayName} title={asg?.title} when={a.submittedAt} reviewed={a.status === "reviewed"} n={a.number} />
                  </button>
                  <Link href={`/teach/reviews/${a.id}`} className="flex flex-col gap-1 rounded-[14px] border border-border bg-card p-4 lg:hidden">
                    <ItemBody name={l?.displayName} title={asg?.title} when={a.submittedAt} reviewed={a.status === "reviewed"} n={a.number} />
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="hidden lg:block">
            {selected ? (
              <ReviewDetail
                key={selected.id}
                state={state}
                attempt={selected}
                reviewer={teacher.name}
                onSend={() => setAnswered(selected.id)}
                nextHref={nextWaiting ? `/teach/reviews?attempt=${nextWaiting.id}` : undefined}
              />
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}

function ItemBody({ name, title, when, reviewed, n }: { name?: string; title?: string; when: string; reviewed: boolean; n: number }) {
  const { t: translate } = useTranslation();
  return (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold">{name}</span>
        <Badge tone={reviewed ? "positive" : "warning"}>{reviewed ? translate("Sent") : translate("Waiting")}</Badge>
      </span>
      <span className="text-[15px]">{translate("{{title}} · attempt {{value}}", { title, value: n })}</span>
      <span className="text-sm text-muted-foreground">{formatDateTime(when)}</span>
    </>
  );
}
