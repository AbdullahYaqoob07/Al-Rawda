"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { cn } from "@/lib/utils";
import { gradeFor, GRADE_SCALE, round } from "@/lib/grades";

/** Letter grade with its descriptor, set as type: a serif letter and a muted label. No pill, no tint. */
export function GradeBadge({ pct, size = "md", showLabel = true, className }: { pct: number | null; size?: "sm" | "md" | "lg"; showLabel?: boolean; className?: string }) {
  const { t: translate } = useTranslation();
  if (pct === null) {
    return <span className={cn("whitespace-nowrap text-[13.5px] text-muted-foreground", className)}>{translate("Not graded yet")}</span>;
  }
  const g = gradeFor(pct);
  return (
    <span className={cn("inline-flex items-baseline gap-1.5 whitespace-nowrap", className)}>
      <span
        className={cn("font-display font-semibold leading-none", size === "sm" ? "text-[17px]" : size === "lg" ? "text-[26px]" : "text-[20px]")}
        aria-hidden="true"
      >
        {g.letter}
      </span>
      <span className="sr-only">{translate("Grade")}{" "}{g.letter}, </span>
      {showLabel ? (
        <span className={cn("text-muted-foreground", size === "lg" ? "text-[15px]" : "text-[13.5px]")}>{translate(g.label)}</span>
      ) : (
        <span className="sr-only">{translate(g.label)}</span>
      )}
    </span>
  );
}

export function formatPct(p: number | null) {
  return p === null ? "–" : `${round(p)}%`;
}

/** The scale printed under each report. */
export function GradeScaleNote({ className }: { className?: string }) {
  const { t: translate } = useTranslation();
  return (
    <dl className={cn("flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground", className)} aria-label={translate("Grade scale")}>
      {GRADE_SCALE.map((g, i) => (
        <div key={g.letter} className="flex gap-1">
          <dt className="font-semibold text-foreground">{g.letter}</dt>
          <dd>
            {i === 0 ? `${g.min}–100` : i === GRADE_SCALE.length - 1 ? translate("below {{number}}", { number: GRADE_SCALE[i - 1].min }) : `${g.min}–${GRADE_SCALE[i - 1].min - 1}`} · {translate(g.label)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Thin horizontal meter for category breakdowns; fills on mount. */
export function Meter({ value, label, color = "var(--primary)" }: { value: number | null; label: string; color?: string }) {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  // No data yet: an empty track, hidden from assistive tech (the row's text already says "—").
  if (value === null) return <div aria-hidden="true" className="h-1.5 w-full rounded-full bg-muted" />;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={round(v)} className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full" style={{ width: on ? `${v}%` : "0%", background: color, transition: "width var(--dur-6) var(--ease-out)" }} />
    </div>
  );
}
