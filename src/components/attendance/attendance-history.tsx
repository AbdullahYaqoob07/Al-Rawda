"use client";

import { useTranslation } from "react-i18next";
import { ATTENDANCE_LABEL, attendanceEntry, attendanceSummary, heldClasses } from "@/lib/attendance";
import { formatYmd } from "@/lib/dates";
import type { AppState, AttendanceStatus, Learner } from "@/lib/types";
import { cn } from "@/lib/utils";

const ink: Record<AttendanceStatus, string> = {
  present: "text-foreground",
  late: "text-warning-fg",
  absent: "text-destructive",
  excused: "text-muted-foreground",
};

/** A learner's attendance, class by class, for the classroom and the family area. */
export function AttendanceHistory({
  state,
  learner,
  cohortId,
  now,
  audience,
  headingId = "att-h",
}: {
  state: AppState;
  learner: Learner;
  cohortId: string;
  now: Date;
  audience: "learner" | "family";
  headingId?: string;
}) {
  const { t: translate } = useTranslation();
  const held = heldClasses(state, cohortId, now).slice().reverse();
  const sum = attendanceSummary(state, learner.id, cohortId, now);
  const counts = { name: learner.displayName, attended: sum.attended, total: sum.counted };
  const summary = [
    audience === "learner"
      ? translate("You attended {{attended}} of {{total}} classes", counts)
      : translate("{{name}} attended {{attended}} of {{total}} classes", counts),
    sum.rate !== null ? ` (${Math.round(sum.rate)}%)` : "",
    ...[
      sum.late ? translate("{{number}} late", { number: sum.late }) : null,
      sum.excused ? translate("{{number}} excused", { number: sum.excused }) : null,
      sum.absent ? translate("{{number}} missed", { number: sum.absent }) : null,
    ]
      .filter(Boolean)
      .map((part) => ` · ${part}`),
  ].join("");

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="font-display text-[24px] font-semibold">
          {translate("Attendance")}
        </h2>
        <p className="text-muted-foreground">
          {held.length === 0
            ? translate("Attendance appears here after the first class.")
            : summary}
        </p>
      </div>
      {held.length ? (
        <div className="relative overflow-x-auto rounded-[16px] border border-border bg-card">
          <table role="table" className="stack-table w-full text-[15px]">
            <caption className="sr-only">{translate("Attendance for each class")}</caption>
            <thead role="rowgroup">
              <tr role="row" className="border-b border-border text-start text-[13px] uppercase tracking-[0.08em] text-muted-foreground">
                <th role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                  {translate("Date")}
                </th>
                <th role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                  {translate("Class")}
                </th>
                <th role="columnheader" scope="col" className="px-4 py-3 text-end font-semibold">
                  {translate("Attendance")}
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="stagger">
              {held.map((l) => {
                const e = attendanceEntry(state, l, learner.id);
                return (
                  <tr role="row" key={l.id} className="border-t border-border first:border-t-0 align-top">
                    <td role="cell" className="whitespace-nowrap px-4 py-3 tabular-nums">{formatYmd(l.date, { weekday: "short", month: "short", day: "numeric" })}</td>
                    <td role="cell" className="px-4 py-3">
                      <span className="block font-medium">{l.title}</span>
                      <span className="text-[13.5px] text-muted-foreground">{l.track === "arabic" ? translate("Arabic") : translate("Qur’an")}</span>
                    </td>
                    <td role="cell" className="px-4 py-3 text-end">
                      {e.status ? (
                        <>
                          <span className={cn("font-semibold", ink[e.status])}>
                            {translate(ATTENDANCE_LABEL[e.status])}
                            {e.minutesLate ? translate(", {{minutesLate}} min", { minutesLate: e.minutesLate }) : ""}
                          </span>
                          {e.source === "meet" ? <span className="block text-[13px] text-muted-foreground">{translate("Joined from the classroom")}</span> : null}
                          {e.record?.note && audience === "family" ? <span className="block text-[13px] text-muted-foreground">{e.record.note}</span> : null}
                        </>
                      ) : (
                        <span className="text-muted-foreground">{translate("Not recorded yet")}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
