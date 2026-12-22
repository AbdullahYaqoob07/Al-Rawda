"use client";

import { CreateCohort } from "@/components/teach/create-cohort";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useTeacher } from "@/components/shell/guard";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { cohortToday, formatSession, formatYmd } from "@/lib/dates";
import { nextClass } from "@/lib/selectors";

export default function CohortsPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Cohorts");
  const { state } = useTeacher();
  const today = cohortToday();
  return (
    <>
      <PageHeading actions={<CreateCohort />} eyebrow={translate("Teacher")} description={translate("Open a cohort to see the roster, update the next session, or view a learner’s private progress.")}>
        {translate("Cohorts")}
      </PageHeading>
      <ul className="grid gap-4 lg:grid-cols-2">
        {state.cohorts.map((c) => {
          const roster = state.enrollments.filter((e) => e.cohortId === c.id && e.status === "confirmed").length;
          const next = nextClass(state, c.id, today);
          return (
            <li key={c.id}>
              <Link href={`/teach/cohorts/${c.id}`} className="flex flex-col gap-2 wrap-anywhere rounded-[16px] border border-border bg-card p-5 hover:border-foreground/50">
                <span className="font-display text-[20px] font-semibold">{c.name}</span>
                <span className="text-[15px] text-muted-foreground">{translate(c.schedule)}</span>
                <span className="text-[15px]">
                  {formatYmd(c.startDate, { month: "short", day: "numeric" })} – {formatYmd(c.endDate, { month: "short", day: "numeric" })}
                </span>
                <span className="text-[14px] text-muted-foreground">
                  {translate(roster === 1 ? "1 confirmed student" : "{{number}} confirmed students", { number: roster })} · {translate("{{taken}} of {{capacity}} places", { taken: c.seatsTaken, capacity: c.capacity })} ·{" "}
                  <span className={c.status === "open" ? "text-primary" : "text-warning-fg"}>{c.status === "open" ? translate("Open") : translate("Full")}</span>
                </span>
                <span className="text-sm text-muted-foreground">{next ? translate("Next: {{title}} · {{when}}", { title: next.title, when: formatSession(next.date, next.time) }) : translate("No upcoming sessions")}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
