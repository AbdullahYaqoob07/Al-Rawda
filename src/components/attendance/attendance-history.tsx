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
  const who = audience === "learner" ? "You" : learner.displayName;
  const parts = [
    sum.late ? `late ${sum.late === 1 ? "once" : `${sum.late} times`}` : null,
    sum.excused ? `${sum.excused} excused` : null,
    sum.absent ? `${sum.absent} missed` : null,
  ].filter(Boolean);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="font-display text-[24px] font-semibold">
          {translate("Attendance")}
        </h2>
        <p className="text-muted-foreground">
          {held.length === 0
            ? "Attendance appears here after the first class."
            : `${who} attended ${sum.attended} of ${sum.counted} ${sum.counted === 1 ? "class" : "classes"}${sum.rate !== null ? ` (${Math.round(sum.rate)}%)` : ""}${parts.length ? `, ${parts.join(", ")}` : ""}.`}
        </p>
      </div>
      {held.length ? (
        <div className="relative overflow-x-auto rounded-[16px] border border-border bg-card">
          <table className="w-full min-w-[420px] text-[15px]">
            <caption className="sr-only">Attendance for each class</caption>
            <thead>
              <tr className="border-b border-border text-start text-[13px] uppercase tracking-[0.08em] text-muted-foreground">
                <th scope="col" className="px-4 py-3 font-semibold">
                  {translate("Date")}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {translate("Class")}
                </th>
                <th scope="col" className="px-4 py-3 text-end font-semibold">
                  {translate("Attendance")}
                </th>
              </tr>
            </thead>
            <tbody className="stagger">
              {held.map((l) => {
                const e = attendanceEntry(state, l, learner.id);
                return (
                  <tr key={l.id} className="border-t border-border first:border-t-0 align-top">
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatYmd(l.date, { weekday: "short", month: "short", day: "numeric" })}</td>
                    <td className="px-4 py-3">
                      <span className="block font-medium">{l.title}</span>
                      <span className="text-[13.5px] text-muted-foreground">{l.track === "arabic" ? translate("Arabic") : translate("Qur’an")}</span>
                    </td>
                    <td className="px-4 py-3 text-end">
                      {e.status ? (
                        <>
                          <span className={cn("font-semibold", ink[e.status])}>
                            {ATTENDANCE_LABEL[e.status]}
                            {e.minutesLate ? `, ${e.minutesLate} min` : ""}
                          </span>
                          {e.source === "meet" ? <span className="block text-[13px] text-muted-foreground">Joined from the classroom</span> : null}
                          {e.record?.note && audience === "family" ? <span className="block text-[13px] text-muted-foreground">{e.record.note}</span> : null}
                        </>
                      ) : (
                        <span className="text-muted-foreground">Not recorded yet</span>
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
