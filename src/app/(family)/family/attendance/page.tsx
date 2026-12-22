"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { useFamily } from "@/components/shell/guard";
import { AttendanceHistory } from "@/components/attendance/attendance-history";
import { EmptyState, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { governingEnrollment } from "@/lib/selectors";
import { useNow } from "@/lib/use-now";

const SELECTED_KEY = "alr:family:selected-learner";

export default function FamilyAttendancePage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Attendance");
  const { state, family } = useFamily();
  const now = useNow(60_000);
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
        <PageHeading>{translate("Attendance")}</PageHeading>
        <EmptyState title={translate("No attendance yet")} action={<LinkButton href="/family">{translate("Back to overview")}</LinkButton>}>
          {translate("Attendance appears here once an enrollment is confirmed and classes begin.")}
        </EmptyState>
      </>
    );
  }

  return (
    <>
      <PageHeading description={translate("Taken by the teacher at every live class.")}>{translate("{{displayName}}’s attendance", { displayName: current.l.displayName })}</PageHeading>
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
      <AttendanceHistory key={current.l.id} state={state} learner={current.l} cohortId={current.e!.cohortId!} now={now} audience="family" />
    </>
  );
}
