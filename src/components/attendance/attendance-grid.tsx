"use client";

import { useTranslation } from "react-i18next";
import { ATTENDANCE_CODE, ATTENDANCE_LABEL, ATTENDANCE_ORDER, attendanceEntry, attendanceSummary } from "@/lib/attendance";
import { formatYmd } from "@/lib/dates";
import type { AppState, AttendanceStatus, Learner, Lesson } from "@/lib/types";
import { cn } from "@/lib/utils";

const ink: Record<AttendanceStatus, string> = {
  present: "text-foreground",
  late: "text-warning-fg",
  absent: "text-destructive",
  excused: "text-muted-foreground",
};

/** Students by classes. Letters only, with a key; nothing is told by color alone. */
export function AttendanceGrid({
  state,
  cohortId,
  roster,
  lessons,
  now,
  onOpen,
}: {
  state: AppState;
  cohortId: string;
  roster: Learner[];
  lessons: Lesson[];
  now: Date;
  onOpen: (lessonId: string) => void;
}) {
  const { t: translate } = useTranslation();
  if (!lessons.length) return <p className="text-muted-foreground">{translate("No classes have been held yet.")}</p>;
  const anyMeet = roster.some((l) => lessons.some((x) => attendanceEntry(state, x, l.id).source === "meet"));
  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-x-auto rounded-[16px] border border-border bg-card">
        <table className="w-full text-[15px]">
          <caption className="sr-only">{translate("Attendance by student and class")}</caption>
          <thead>
            <tr className="border-b border-border text-start align-bottom">
              <th scope="col" className="sticky start-0 z-[1] bg-card px-3 py-3 font-semibold sm:px-4">
                {translate("Student")}
              </th>
              {lessons.map((x) => (
                <th key={x.id} scope="col" className="px-2 py-2 text-center font-normal">
                  <button
                    type="button"
                    onClick={() => onOpen(x.id)}
                    className="flex w-full min-w-14 flex-col items-center rounded-[10px] px-2 py-1.5 leading-tight transition-colors duration-[var(--dur-2)] hover:bg-muted"
                  >
                    <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{x.track === "arabic" ? translate("Arabic") : translate("Qur’an")}</span>
                    <span className="font-semibold">{formatYmd(x.date, { month: "short", day: "numeric" })}</span>
                    <span className="sr-only">{translate(", open the register")}</span>
                  </button>
                </th>
              ))}
              <th scope="col" className="px-4 py-3 text-end font-semibold">
                {translate("Attended")}
              </th>
            </tr>
          </thead>
          <tbody>
            {roster.map((l) => {
              const sum = attendanceSummary(state, l.id, cohortId, now);
              return (
                <tr key={l.id} className="border-t border-border first:border-t-0">
                  <th scope="row" className="sticky start-0 z-[1] bg-card px-4 py-3 text-start font-semibold">
                    {l.displayName}
                  </th>
                  {lessons.map((x) => {
                    const e = attendanceEntry(state, x, l.id);
                    return (
                      <td key={x.id} className="px-2 py-3 text-center">
                        {e.status ? (
                          <span className={cn("font-display text-[18px] font-semibold", e.source === "meet" ? "text-muted-foreground italic" : ink[e.status])}>
                            <span aria-hidden="true">
                              {ATTENDANCE_CODE[e.status]}
                              {e.source === "meet" ? "*" : ""}
                            </span>
                            <span className="sr-only">
                              {translate(ATTENDANCE_LABEL[e.status])}
                              {e.minutesLate ? translate(", {{minutesLate}} minutes", { minutesLate: e.minutesLate }) : ""}
                              {e.source === "meet" ? translate(", from Join class, not yet confirmed") : ""}
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            <span aria-hidden="true">–</span>
                            <span className="sr-only">{translate("Not recorded")}</span>
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="whitespace-nowrap px-4 py-3 text-end tabular-nums">
                    <span className="font-semibold">{sum.attended}</span>
                    <span className="text-muted-foreground">{" "}{translate("of {{counted}}", { counted: sum.counted })}</span>
                    {sum.rate !== null ? <span className="block text-[13px] text-muted-foreground">{Math.round(sum.rate)}%</span> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-[13.5px] text-muted-foreground" aria-label={translate("Key")}>
        {ATTENDANCE_ORDER.map((st) => (
          <div key={st} className="flex gap-1.5">
            <dt className={cn("font-display font-semibold", ink[st])}>{ATTENDANCE_CODE[st]}</dt>
            <dd>{translate(ATTENDANCE_LABEL[st])}</dd>
          </div>
        ))}
        <div className="flex gap-1.5">
          <dt className="font-semibold">–</dt>
          <dd>{translate("Not recorded")}</dd>
        </div>
        {anyMeet ? (
          <div className="flex gap-1.5">
            <dt className="font-semibold italic">*</dt>
            <dd>{translate("From Join class, register not taken yet")}</dd>
          </div>
        ) : null}
      </dl>
      <p className="text-[13.5px] text-muted-foreground">{translate("Excused absences don’t count toward the attendance rate.")}</p>
    </div>
  );
}
