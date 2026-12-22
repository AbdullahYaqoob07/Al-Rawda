"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { CalendarClock } from "@/components/ui/icons";
import { JoinClassButton } from "@/components/shared/join-class";
import { Badge } from "@/components/ui/badge";
import { formatSession } from "@/lib/dates";
import { canJoin, joinInfo } from "@/lib/schedule";
import type { Lesson } from "@/lib/types";
import { useNow } from "@/lib/use-now";

export function sessionLabel(l: Lesson, today: string, now: Date = new Date()): { text: string; tone: "positive" | "warning" | "neutral" | "danger" | "russet" } {
  const info = joinInfo(l, now);
  if (info.status === "live") return { text: "Live now", tone: "positive" };
  if (info.status === "joinable") return { text: "Starting soon", tone: "positive" };
  if (l.session === "cancelled") return { text: "Cancelled", tone: "danger" };
  if (l.session === "rescheduled" && info.status !== "ended") return { text: "Rescheduled", tone: "warning" };
  if (info.status === "ended" || l.date < today) return { text: "Completed", tone: "neutral" };
  return { text: "Upcoming", tone: "russet" };
}

/** Agenda view shared by Family > Schedule and the classroom. The meeting link itself is never displayed. */
export function ScheduleList({ lessons, today, learnerLinks }: { lessons: Lesson[]; today: string; learnerLinks?: boolean }) {
  const { t: translate } = useTranslation();
  const now = useNow(30_000);
  return (
    <ul className="stagger flex flex-col gap-3">
      {lessons.map((l) => {
        const s = sessionLabel(l, today, now);
        const info = joinInfo(l, now);
        return (
          <li key={l.id} className="lift flex flex-col gap-3 rounded-[16px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <CalendarClock className="mt-0.5 size-5 shrink-0 text-russet" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">
                  <span className="me-2 text-sm font-semibold uppercase tracking-wider text-russet">{l.track === "arabic" ? translate("Arabic") : translate("Qur’an")}</span>
                  {learnerLinks ? (
                    <Link href={`/learn/lessons/${l.id}`} className="underline-offset-4 hover:underline">
                      {l.title}
                    </Link>
                  ) : (
                    l.title
                  )}
                </p>
                <p className={l.session === "cancelled" ? "text-muted-foreground line-through" : "text-muted-foreground"}>
                  {translate("{{when}} · {{durationMin}} min · Google Meet", { when: formatSession(l.date, l.time), durationMin: l.durationMin })}
                </p>
                {l.session === "rescheduled" && l.rescheduledFrom ? (
                  <p className="text-sm">{translate("New time above. Was {{when}}.", { when: formatSession(l.rescheduledFrom.date, l.rescheduledFrom.time) })}</p>
                ) : null}
              </div>
            </div>
            <div className="flex items-center gap-3 ps-8 sm:ps-0">
              <Badge tone={s.tone}>{translate(s.text)}</Badge>
              {canJoin(info) ? <JoinClassButton lesson={l} now={now} size="sm" showStatus={false} /> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
