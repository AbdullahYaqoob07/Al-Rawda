"use client";

import Link from "next/link";
import { CalendarClock, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatSession } from "@/lib/dates";
import type { Lesson } from "@/lib/types";

export function sessionLabel(l: Lesson, today: string): { text: string; tone: "positive" | "warning" | "neutral" | "danger" | "russet" } {
  if (l.session === "open") return { text: "Join window open", tone: "positive" };
  if (l.session === "cancelled") return { text: "Cancelled", tone: "danger" };
  if (l.session === "rescheduled") return { text: "Rescheduled", tone: "warning" };
  if (l.session === "completed" || l.date < today) return { text: "Completed", tone: "neutral" };
  return { text: "Upcoming", tone: "russet" };
}

/** Agenda view shared by Family > Schedule and the classroom. */
export function ScheduleList({ lessons, today, learnerLinks }: { lessons: Lesson[]; today: string; learnerLinks?: boolean }) {
  return (
    <ul className="flex flex-col gap-3">
      {lessons.map((l) => {
        const s = sessionLabel(l, today);
        return (
          <li key={l.id} className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <CalendarClock className="mt-0.5 size-5 shrink-0 text-russet" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">
                  <span className="me-2 text-sm font-semibold uppercase tracking-wider text-russet">{l.track === "arabic" ? "Arabic" : "Qur’an"}</span>
                  {learnerLinks ? (
                    <Link href={`/learn/lessons/${l.id}`} className="underline-offset-4 hover:underline">
                      {l.title}
                    </Link>
                  ) : (
                    l.title
                  )}
                </p>
                <p className={l.session === "cancelled" ? "text-muted-foreground line-through" : "text-muted-foreground"}>
                  {formatSession(l.date, l.time)} · {l.durationMin} min
                </p>
                {l.session === "rescheduled" && l.rescheduledFrom ? (
                  <p className="text-sm">
                    New time above. Was {formatSession(l.rescheduledFrom.date, l.rescheduledFrom.time)}.
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex items-center gap-3 ps-8 sm:ps-0">
              <Badge tone={s.tone}>{s.text}</Badge>
              {l.session === "open" ? (
                <a href={l.meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline underline-offset-4">
                  Join class <ExternalLink className="size-4" aria-hidden="true" />
                  <span className="sr-only">(opens the meeting in a new tab)</span>
                </a>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
