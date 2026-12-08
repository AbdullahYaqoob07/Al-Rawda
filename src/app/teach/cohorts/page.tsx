"use client";

import Link from "next/link";
import { useTeacher } from "@/components/shell/guard";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { cohortToday, formatSession, formatYmd } from "@/lib/dates";
import { nextClass } from "@/lib/selectors";

export default function CohortsPage() {
  useDocumentTitle("Cohorts");
  const { state } = useTeacher();
  const today = cohortToday();
  return (
    <>
      <PageHeading eyebrow="Teacher" description="Open a cohort to see the roster, update the next session, or view a learner’s private progress.">
        Cohorts
      </PageHeading>
      <ul className="grid gap-4 lg:grid-cols-2">
        {state.cohorts.map((c) => {
          const roster = state.enrollments.filter((e) => e.cohortId === c.id && e.status === "confirmed").length;
          const next = nextClass(state, c.id, today);
          return (
            <li key={c.id}>
              <Link href={`/teach/cohorts/${c.id}`} className="flex flex-col gap-2 rounded-[16px] border border-border bg-card p-5 hover:border-foreground/50">
                <span className="font-display text-[20px] font-semibold">{c.name}</span>
                <span className="text-[15px] text-muted-foreground">{c.schedule}</span>
                <span className="text-[15px]">
                  {formatYmd(c.startDate, { month: "short", day: "numeric" })} – {formatYmd(c.endDate, { month: "short", day: "numeric" })}
                </span>
                <span className="flex flex-wrap gap-2">
                  <Badge tone="positive">{roster} confirmed learners</Badge>
                  <Badge tone={c.status === "open" ? "neutral" : "warning"}>
                    {c.seatsTaken}/{c.capacity} places · {c.status === "open" ? "open" : "full"}
                  </Badge>
                </span>
                <span className="text-sm text-muted-foreground">{next ? `Next: ${next.title} · ${formatSession(next.date, next.time)}` : "No upcoming sessions"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
