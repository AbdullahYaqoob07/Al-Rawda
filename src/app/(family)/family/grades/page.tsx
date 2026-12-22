"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { useFamily } from "@/components/shell/guard";
import { EmptyState, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { GradesView } from "@/components/grades/grades-view";
import { cohortToday } from "@/lib/dates";
import { governingEnrollment } from "@/lib/selectors";

const SELECTED_KEY = "alr:family:selected-learner";

export default function FamilyGradesPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Grades");
  const { state, family } = useFamily();
  const today = cohortToday();
  const enrolled = state.learners
    .filter((l) => l.familyId === family.id)
    .map((l) => ({ l, e: governingEnrollment(state, l.id) }))
    .filter((x) => x.e?.status === "confirmed" && x.e.cohortId);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore the parent's last chosen child after hydration
    setSelectedId(localStorage.getItem(SELECTED_KEY));
  }, []);
  const current = enrolled.find((x) => x.l.id === selectedId) ?? enrolled[0];

  if (!current) {
    return (
      <>
        <PageHeading>{translate("Grades")}</PageHeading>
        <EmptyState title={translate("No grades yet")} action={<LinkButton href="/family">{translate("Back to overview")}</LinkButton>}>
          {translate("Grades and weekly reports appear here once an enrollment is confirmed and the first work is marked.")}
        </EmptyState>
      </>
    );
  }
  const cohort = state.cohorts.find((c) => c.id === current.e!.cohortId)!;

  return (
    <>
      <PageHeading description={translate("Weekly reports, every mark so far, and how each grade is calculated.")}>
        {translate("{{displayName}}’s grades", { displayName: current.l.displayName })}
      </PageHeading>
      {enrolled.length > 1 ? (
        <div role="radiogroup" aria-label={translate("Child")} className="flex flex-wrap gap-2">
          {enrolled.map(({ l }) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={l.id === current.l.id}
              onClick={() => {
                setSelectedId(l.id);
                localStorage.setItem(SELECTED_KEY, l.id);
              }}
              className="min-h-11 rounded-full border-[1.5px] border-input bg-card px-5 font-semibold transition-colors aria-checked:border-foreground"
            >
              {l.displayName}
            </button>
          ))}
        </div>
      ) : null}
      <GradesView key={current.l.id} state={state} learner={current.l} cohort={cohort} today={today} audience="family" />
    </>
  );
}
