"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { ChevronDown, Printer } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { GradeBadge, GradeScaleNote, Meter, formatPct } from "@/components/grades/grade-ui";
import { ArabicAware } from "@/components/learn/lesson-view";
import { addDays, formatDateTime, formatYmd } from "@/lib/dates";
import { attendance, KIND_LABEL, standing, TRACK_LABEL } from "@/lib/grades";
import type { AppState, Cohort, Learner, ReportCard, Track } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * One weekly report. Published reports carry the teacher's comments; the
 * current week shows the same layout as a live "in progress" preview.
 */
export function ReportCardView({
  state,
  learner,
  cohort,
  week,
  report,
  today,
  defaultOpen = false,
}: {
  state: AppState;
  learner: Learner;
  cohort: Cohort;
  week: number;
  report?: ReportCard;
  today: string;
  defaultOpen?: boolean;
}) {
  const { t: translate } = useTranslation();
  const [open, setOpen] = React.useState(defaultOpen);
  const st = standing(state, learner.id, week);
  const att = attendance(state, learner.id, cohort.id, today, week);
  const from = cohort.startDate;
  const to = addDays(cohort.startDate, week * 7 - 1);
  const panelId = `report-${learner.id}-${week}`;

  return (
    <article className={cn("report-card overflow-hidden rounded-[20px] border bg-card", report ? "border-border" : "border-dashed border-input")}>
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-5 text-start transition-colors duration-[var(--dur-2)] hover:bg-background/50 sm:p-6"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-russet">
              {report ? translate("Weekly report") : "In progress"}
            </span>
            <span className="font-display text-[22px] font-semibold leading-tight text-foreground">{translate("Week")}{" "}{week} report</span>
            <span className="text-[14px] font-normal text-muted-foreground">
              {report ? `Published ${formatDateTime(report.publishedAt)} by ${report.teacher}` : "Updates as new marks arrive. Your teacher publishes it at the end of the week."}
            </span>
          </span>
          <span className="flex items-center gap-3">
            <span className="font-display text-[26px] font-semibold tabular-nums text-foreground">{formatPct(st.overall)}</span>
            <GradeBadge pct={st.overall} />
            <ChevronDown
              className={cn("size-5 text-muted-foreground transition-transform duration-[var(--dur-3)] ease-[var(--ease-out)]", open && "rotate-180")}
              aria-hidden="true"
            />
          </span>
        </button>
      </h3>

      <div
        id={panelId}
        role="region"
        aria-label={`Week ${week} report details`}
        className="grid transition-[grid-template-rows] duration-[var(--dur-5)] ease-[var(--ease-out)]"
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <div className="flex flex-col gap-6 border-t border-border p-5 sm:p-6">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[14.5px] sm:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">{translate("Student")}</dt>
                <dd className="font-semibold">{learner.displayName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{translate("Group")}</dt>
                <dd className="font-semibold">{cohort.name.split("·")[0].trim()}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Period</dt>
                <dd className="font-semibold">
                  {formatYmd(from, { month: "short", day: "numeric" })} to {formatYmd(to, { month: "short", day: "numeric" })}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{translate("Attendance")}</dt>
                <dd className="font-semibold">
                  {att.attended} of {att.total} classes
                </dd>
              </div>
            </dl>

            <div className="relative overflow-x-auto rounded-[14px] border border-border">
              <table className="w-full min-w-[480px] text-[15px]">
                <caption className="sr-only">{translate("Week")}{" "}{week} grades by subject</caption>
                <thead className="bg-muted/50 text-start text-[12.5px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">{translate("Subject")}</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Breakdown</th>
                    <th scope="col" className="px-4 py-2.5 text-end font-semibold">Mark</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">{translate("Grade")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(["arabic", "quran"] as Track[]).map((t) => {
                    const sub = st[t];
                    return (
                      <tr key={t} className="border-t border-border align-top">
                        <th scope="row" className="px-4 py-3 text-start font-semibold">{TRACK_LABEL[t]}</th>
                        <td className="px-4 py-3">
                          <ul className="flex flex-col gap-2">
                            {sub.categories.map((c) => (
                              <li key={c.kind} className="grid grid-cols-[minmax(0,1fr)_44px] items-center gap-x-3 gap-y-1 text-[13.5px]">
                                <span className="text-muted-foreground">
                                  {KIND_LABEL[c.kind]} <span className="text-[12px]">({Math.round(c.weight * 100)}%)</span>
                                </span>
                                <span className="text-end tabular-nums">{formatPct(c.pct)}</span>
                                <span className="col-span-2">
                                  <Meter value={c.pct} label={`${TRACK_LABEL[t]} ${KIND_LABEL[c.kind]}`} color={t === "arabic" ? "var(--series-arabic)" : "var(--series-quran)"} />
                                </span>
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="px-4 py-3 text-end font-display text-[20px] font-semibold tabular-nums">{formatPct(sub.pct)}</td>
                        <td className="px-4 py-3">
                          <GradeBadge pct={sub.pct} size="sm" />
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="border-t-2 border-border bg-background/40">
                    <th scope="row" className="px-4 py-3 text-start font-semibold" colSpan={2}>
                      {translate("Overall")}
                    </th>
                    <td className="px-4 py-3 text-end font-display text-[20px] font-semibold tabular-nums">{formatPct(st.overall)}</td>
                    <td className="px-4 py-3">
                      <GradeBadge pct={st.overall} size="sm" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {report ? (
              <section aria-label="Teacher comments" className="grid gap-4 md:grid-cols-3">
                {(
                  [
                    ["Arabic", report.comments.arabic],
                    ["Qur’an", report.comments.quran],
                    ["Overall", report.comments.overall],
                  ] as const
                ).map(([label, text]) => (
                  <figure key={label} className="flex flex-col gap-1.5 rounded-[14px] bg-background/60 p-4">
                    <figcaption className="text-[12.5px] font-semibold uppercase tracking-wider text-russet">{label}</figcaption>
                    <blockquote className="text-[15px] leading-6">
                      <ArabicAware text={text} />
                    </blockquote>
                  </figure>
                ))}
              </section>
            ) : (
              <p className="rounded-[14px] bg-background/60 p-4 text-[15px] text-muted-foreground">
                Teacher comments are added when the report is published.
              </p>
            )}

            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border pt-4">
              <GradeScaleNote />
              {report ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-input bg-card px-3.5 text-[14px] font-semibold transition-colors hover:bg-background"
                >
                  <Printer className="size-4" aria-hidden="true" /> Print report
                </button>
              ) : (
                <Badge tone="outline">Not yet published</Badge>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
