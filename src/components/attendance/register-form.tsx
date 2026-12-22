"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveRegister } from "@/lib/actions";
import { ATTENDANCE_LABEL, ATTENDANCE_ORDER, attendanceEntry } from "@/lib/attendance";
import { formatClock, formatDateTime, formatSession } from "@/lib/dates";
import { ApiError } from "@/lib/store";
import type { AppState, AttendanceStatus, Learner, Lesson } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Line {
  status: AttendanceStatus | null;
  minutesLate: string;
  note: string;
}


function initialLines(state: AppState, lesson: Lesson, roster: Learner[]): Record<string, Line> {
  return Object.fromEntries(
    roster.map((l) => {
      const e = attendanceEntry(state, lesson, l.id);
      return [l.id, { status: e.status, minutesLate: e.minutesLate ? String(e.minutesLate) : "", note: e.record?.note ?? "" }];
    }),
  );
}

/** The register for one class. Students who pressed Join class are pre-filled; the teacher confirms and saves. */
export function RegisterForm({ state, lesson, roster, takenBy }: { state: AppState; lesson: Lesson; roster: Learner[]; takenBy: string }) {
  const { t: translate } = useTranslation();
  const [lines, setLines] = React.useState(() => initialLines(state, lesson, roster));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [baseline, setBaseline] = React.useState(() => JSON.stringify(initialLines(state, lesson, roster)));
  const dirty = JSON.stringify(lines) !== baseline;
  const taken = state.attendance.filter((a) => a.lessonId === lesson.id);
  const lastTaken = taken.sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];
  const unset = roster.filter((l) => !lines[l.id]?.status).length;

  function setLine(id: string, patch: Partial<Line>) {
    setLines((cur) => ({ ...cur, [id]: { ...cur[id], ...patch } }));
    setError(null);
  }

  function fillPresent() {
    setLines((cur) => Object.fromEntries(Object.entries(cur).map(([id, v]) => [id, v.status ? v : { ...v, status: "present" as const }])));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (unset) {
      setError(translate(unset === 1 ? "Choose a status for one more student before saving." : "Choose a status for {{number}} more students before saving.", { number: unset }));
      return;
    }
    setSaving(true);
    try {
      const n = await saveRegister(
        lesson.id,
        roster.map((l) => ({
          learnerId: l.id,
          status: lines[l.id].status!,
          minutesLate: lines[l.id].status === "late" && lines[l.id].minutesLate ? Number(lines[l.id].minutesLate) : undefined,
          note: lines[l.id].note,
        })),
        takenBy,
      );
      setBaseline(JSON.stringify(lines));
      toast.success(translate(n === 1 ? "Register saved for 1 student." : "Register saved for {{number}} students.", { number: n }));
    } catch (err) {
      setError(err instanceof ApiError ? translate(err.message) : translate("The register wasn’t saved. Try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-[24px] font-semibold leading-tight">{lesson.title}</h2>
        <p className="text-muted-foreground">
          {lesson.track === "arabic" ? translate("Arabic") : translate("Qur’an")}{" "}{translate("· {{when}} · {{durationMin}} min", { when: formatSession(lesson.date, lesson.time), durationMin: lesson.durationMin })}
        </p>
        <p className="text-[14px] text-muted-foreground">
          {lastTaken
            ? translate("Register taken by {{takenBy}}, {{when}}.", { takenBy: lastTaken.takenBy, when: formatDateTime(lastTaken.takenAt) })
            : translate("Register not taken yet. Students who joined from their classroom are already filled in.")}
        </p>
      </div>

      {roster.length === 0 ? (
        <p className="text-muted-foreground">{translate("No students are confirmed in this cohort yet.")}</p>
      ) : (
        <ul className="stagger divide-y divide-border rounded-[16px] border border-border bg-card">
          {roster.map((l) => {
            const line = lines[l.id];
            const join = state.joins.find((j) => j.lessonId === lesson.id && j.learnerId === l.id);
            const gid = `reg-${lesson.id}-${l.id}`;
            return (
              <li key={l.id} className="grid gap-3 p-4 md:grid-cols-[minmax(150px,1fr)_auto] md:items-center md:gap-x-6 lg:grid-cols-[minmax(150px,1fr)_auto_minmax(180px,1fr)]">
                <div className="min-w-0">
                  <p id={`${gid}-name`} className="font-semibold">
                    {l.displayName}
                  </p>
                  <p className="text-[13.5px] text-muted-foreground">{join ? translate("Joined from the classroom at {{at}}", { at: formatClock(join.at) }) : translate("Did not join from the classroom")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div role="radiogroup" aria-labelledby={`${gid}-name`} className="grid w-full grid-cols-2 rounded-[12px] border border-input bg-background p-1 sm:inline-flex sm:w-auto">
                    {ATTENDANCE_ORDER.map((st) => (
                      <label
                        key={st}
                        className={cn(
                          "relative inline-flex min-h-10 cursor-pointer items-center justify-center rounded-[9px] px-3 text-[14px] font-medium text-muted-foreground transition-[background-color,color,box-shadow] duration-[var(--dur-2)]",
                          "hover:text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                          line.status === st && "bg-card font-semibold text-foreground shadow-[0_1px_3px_rgba(73,35,16,0.18)]",
                        )}
                      >
                        <input
                          type="radio"
                          name={gid}
                          value={st}
                          checked={line.status === st}
                          onChange={() => setLine(l.id, { status: st })}
                          className="sr-only"
                        />
                        {translate(ATTENDANCE_LABEL[st])}
                      </label>
                    ))}
                  </div>
                  {line.status === "late" ? (
                    <label className="flex items-center gap-2 text-[14px] text-muted-foreground">
                      <Input
                        inputMode="numeric"
                        value={line.minutesLate}
                        onChange={(e) => setLine(l.id, { minutesLate: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })}
                        className="h-10 w-16 text-center tabular-nums"
                        aria-label={translate("Minutes late, {{displayName}}", { displayName: l.displayName })}
                      />
                      {translate("min late")}
                    </label>
                  ) : null}
                </div>
                <Input
                  value={line.note}
                  onChange={(e) => setLine(l.id, { note: e.target.value })}
                  placeholder={translate("Note (optional)")}
                  aria-label={translate("Note for {{displayName}}", { displayName: l.displayName })}
                  className="h-10 md:col-span-2 lg:col-span-1"
                  maxLength={140}
                />
              </li>
            );
          })}
        </ul>
      )}

      {error ? <Alert tone="error">{error}</Alert> : null}

      {roster.length ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" pending={saving} pendingLabel={translate("Saving…")} disabled={!dirty && !!lastTaken}>
            {lastTaken ? translate("Save changes") : translate("Save register")}
          </Button>
          {unset ? (
            <Button type="button" variant="secondary" onClick={fillPresent}>
              {translate("Mark the rest present")}
            </Button>
          ) : null}
          <p className="text-[14px] text-muted-foreground" aria-live="polite">
            {dirty ? translate("Unsaved changes") : lastTaken ? translate("All changes saved") : ""}
          </p>
        </div>
      ) : null}
    </form>
  );
}
