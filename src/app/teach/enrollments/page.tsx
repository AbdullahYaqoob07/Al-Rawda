"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useTeacher } from "@/components/shell/guard";
import { EmptyState, EnrollmentStatusBadge, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/utils";

export default function EnrollmentQueuePage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Enrollments");
  const { state } = useTeacher();
  const { values, set, reset, active } = useUrlFilters(["q", "cohort", "status", "sort"] as const, "alr:teach-enrollments");
  const rows = state.enrollments
    .filter((e) => e.status !== "draft")
    .map((e) => ({ e, l: state.learners.find((x) => x.id === e.learnerId), f: state.families.find((x) => x.id === e.familyId), c: state.cohorts.find((x) => x.id === e.cohortId) }))
    .filter(({ e, l, f }) => {
      const q = values.q.trim().toLowerCase();
      return (
        (!q || [l?.displayName, f?.adultName, f?.email, e.reference].some((v) => v?.toLowerCase().includes(q))) &&
        (!values.cohort || e.cohortId === values.cohort) &&
        (!values.status || e.status === values.status)
      );
    })
    .sort((a, b) =>
      values.sort === "newest" ? (b.e.submittedAt ?? "").localeCompare(a.e.submittedAt ?? "") : (a.e.submittedAt ?? "").localeCompare(b.e.submittedAt ?? ""),
    );

  return (
    <>
      <PageHeading eyebrow={translate("Teacher")} description={translate("Check each transfer against the reference, then confirm payment or ask the family for a correction.")}>
        {translate("Enrollments")}
      </PageHeading>
      <form role="search" aria-label={translate("Filter enrollments")} className="grid gap-4 rounded-[16px] border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => e.preventDefault()}>
        <Field>
          <FieldLabel htmlFor="q">{translate("Search")}</FieldLabel>
          <Input id="q" type="search" placeholder={translate("Learner, family or reference")} value={values.q} onChange={(e) => set("q", e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="cohort">{translate("Cohort")}</FieldLabel>
          <NativeSelect id="cohort" value={values.cohort || "all"} onChange={(e) => set("cohort", e.target.value)}>
            <option value="all">{translate("All cohorts")}</option>
            {state.cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="status">{translate("Status")}</FieldLabel>
          <NativeSelect id="status" value={values.status || "all"} onChange={(e) => set("status", e.target.value)}>
            <option value="all">{translate("All statuses")}</option>
            <option value="pending">{translate("Payment pending")}</option>
            <option value="needs_action">{translate("Needs action")}</option>
            <option value="confirmed">{translate("Confirmed")}</option>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="sort">{translate("Sort")}</FieldLabel>
          <NativeSelect id="sort" value={values.sort || "oldest"} onChange={(e) => set("sort", e.target.value === "oldest" ? "" : e.target.value)}>
            <option value="oldest">{translate("Oldest first")}</option>
            <option value="newest">{translate("Newest first")}</option>
          </NativeSelect>
        </Field>
        {active ? (
          <Button type="button" variant="ghost" className="self-start" onClick={reset}>
            {translate("Reset filters")}
          </Button>
        ) : null}
      </form>
      <p role="status" className="text-[15px] text-muted-foreground">
        {rows.length} {rows.length === 1 ? translate("enrollment") : translate("enrollments")}
      </p>
      {rows.length === 0 ? (
        <EmptyState title={translate("No enrollments match")} action={active ? <Button variant="secondary" onClick={reset}>{translate("Reset filters")}</Button> : undefined}>
          {active ? translate("Try a different status or cohort.") : translate("New enrollments appear here when families submit them.")}
        </EmptyState>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-[16px] border border-border bg-card md:block">
            <table className="w-full text-start text-[15px]">
              <caption className="sr-only">{translate("Enrollments")}</caption>
              <thead className="bg-muted text-sm">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">{translate("Learner")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{translate("Reference")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{translate("Cohort")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{translate("Amount")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{translate("Submitted")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{translate("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(({ e, l, f, c }) => (
                  <tr key={e.id} id={`row-${e.id}`} className="hover:bg-background/60">
                    <td className="px-4 py-3">
                      <Link href={`/teach/enrollments/${e.id}`} className="font-semibold text-primary underline underline-offset-4">
                        {l?.displayName}
                      </Link>
                      <span className="block text-sm text-muted-foreground">{f?.adultName || f?.email}</span>
                    </td>
                    <td className="px-4 py-3 font-mono">{e.reference}</td>
                    <td className="px-4 py-3">{c?.name.split("·")[0]}</td>
                    <td className="px-4 py-3">{formatMoney(e.amountCents, e.currency)}</td>
                    <td className="px-4 py-3">{e.submittedAt ? formatDateTime(e.submittedAt) : "—"}</td>
                    <td className="px-4 py-3">
                      <EnrollmentStatusBadge status={e.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-col gap-3 md:hidden">
            {rows.map(({ e, l, c }) => (
              <li key={e.id}>
                <Link href={`/teach/enrollments/${e.id}`} className="flex flex-col gap-1.5 rounded-[14px] border border-border bg-card p-4">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{l?.displayName}</span>
                    <EnrollmentStatusBadge status={e.status} />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {e.reference} · {c?.name.split("·")[0]} · {formatMoney(e.amountCents, e.currency)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
