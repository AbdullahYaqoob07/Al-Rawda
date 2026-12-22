"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import { JoinClassButton } from "@/components/shared/join-class";
import { Badge } from "@/components/ui/badge";
import { PILOT } from "@/content/pilot";
import { addDays, formatSession, formatTime, formatYmd } from "@/lib/dates";
import { canJoin, joinInfo, relativeUntil } from "@/lib/schedule";
import { publishedLessons } from "@/lib/selectors";
import type { AppState, Cohort, Lesson } from "@/lib/types";
import { cn } from "@/lib/utils";

const trackName = (l: Lesson) => (l.track === "arabic" ? "Arabic" : "Qur’an");

/** The class a learner should see first: one that can be joined now, else the next one coming up. */
export function featuredClass(state: AppState, cohortId: string, now: Date) {
  const lessons = publishedLessons(state, cohortId);
  return (
    lessons.find((l) => canJoin(joinInfo(l, now))) ??
    lessons.find((l) => joinInfo(l, now).status === "upcoming")
  );
}

export function NextClassPanel({ state, cohort, learnerId, now }: { state: AppState; cohort: Cohort; learnerId: string; now: Date }) {
  const { t: translate } = useTranslation();
  const l = featuredClass(state, cohort.id, now);
  if (!l) {
    return (
      <section className="rounded-[20px] border border-border bg-card p-6">
        <p className="font-display text-xl font-semibold">{translate("No more classes are scheduled")}</p>
        <p className="mt-1 text-muted-foreground">{translate("Your teacher will add the next group of classes here.")}</p>
      </section>
    );
  }
  const info = joinInfo(l, now);
  const live = canJoin(info);
  return (
    <section
      aria-labelledby="next-class-h"
      className="relative overflow-hidden rounded-[22px] bg-primary p-6 text-primary-foreground shadow-[0_24px_50px_-30px_rgba(0,47,28,0.8)] sm:p-8"
    >
      <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute -right-16 -top-16 size-72 opacity-[0.10]">
        <path d="M100 10 C150 10 180 50 180 100 L180 190 L20 190 L20 100 C20 50 50 10 100 10Z" fill="none" stroke="#fff" strokeWidth="2" />
        <path d="M100 40 C135 40 155 70 155 105 L155 190 L45 190 L45 105 C45 70 65 40 100 40Z" fill="none" stroke="#fff" strokeWidth="2" />
      </svg>
      <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#cfe0d2]">
            {live ? (info.status === "live" ? translate("Live now") : translate("Starting soon")) : translate("Next class")}
          </p>
          <h2 id="next-class-h" className="font-display text-[28px] font-semibold leading-tight text-white sm:text-[34px]">
            {l.title}
          </h2>
          <p className="text-[16px] text-[#e2ece4]">
            <span className="font-semibold text-white">{translate(trackName(l))}</span>{" "}{translate("· {{when}} · {{durationMin}} min", { when: formatSession(l.date, l.time), durationMin: l.durationMin })}
          </p>
          <p className="text-[15px] text-[#cfe0d2]">
            {translate("On Google Meet")}
            {!live ? <> · {translate("starts {{when}}", { when: relativeUntil(info.startsAt, now) })}</> : null}
          </p>
        </div>
        <JoinClassButton lesson={l} learnerId={learnerId} now={now} size="lg" tone="inverse" className="md:items-end" />
      </div>
    </section>
  );
}

export function WeeklySchedule({ state, cohort, learnerId, now, today }: { state: AppState; cohort: Cohort; learnerId: string; now: Date; today: string }) {
  const { t: translate } = useTranslation();
  const lessons = publishedLessons(state, cohort.id);
  const weeks = Array.from(new Set(lessons.map((l) => l.week))).sort((a, b) => a - b);
  const currentWeek = weeks.find((w) => {
    const from = addDays(cohort.startDate, (w - 1) * 7);
    return today >= from && today <= addDays(from, 6);
  });
  const past = weeks.filter((w) => currentWeek !== undefined && w < currentWeek);
  const ahead = weeks.filter((w) => !past.includes(w));

  const renderWeek = (w: number) => {
    const from = addDays(cohort.startDate, (w - 1) * 7);
    const items = lessons.filter((l) => l.week === w);
    return (
      <section key={w} aria-labelledby={`wk-${w}`} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 id={`wk-${w}`} className="font-display text-[20px] font-semibold">
            {translate("Week")}{" "}{w}
          </h3>
          <span className="text-[14px] text-muted-foreground">
            {translate("{{from}} to {{to}}", { from: formatYmd(from, { month: "short", day: "numeric" }), to: formatYmd(addDays(from, 6), { month: "short", day: "numeric" }) })}
          </span>
          {w === currentWeek ? <Badge tone="positive">{translate("This week")}</Badge> : null}
        </div>
        <ul className="stagger flex flex-col gap-2.5">
          {items.map((l) => (
            <ClassRow key={l.id} lesson={l} learnerId={learnerId} now={now} />
          ))}
        </ul>
      </section>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {ahead.map(renderWeek)}
      {past.length ? (
        <details className="group rounded-[16px] border border-border bg-card/60 px-4 sm:px-5">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between py-3 font-semibold">
            {translate("Earlier weeks ({{number}})", { number: past.length })}
            <ArrowRight className="directional-icon size-4 transition-transform duration-[var(--dur-3)] group-open:rotate-90" aria-hidden="true" />
          </summary>
          <div className="flex flex-col gap-6 pb-5 pt-2">{past.map(renderWeek)}</div>
        </details>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {translate("All times are {{timezoneLabel}}. If a class moves, the new time appears here and on your parent’s schedule.", { timezoneLabel: translate(PILOT.timezoneLabel) })}
      </p>
    </div>
  );
}

function ClassRow({ lesson: l, learnerId, now }: { lesson: Lesson; learnerId: string; now: Date }) {
  const { t: translate } = useTranslation();
  const info = joinInfo(l, now);
  const ended = info.status === "ended";
  const wd = formatYmd(l.date, { weekday: "short" });
  const day = Number(l.date.slice(8));
  return (
    <li
      className={cn(
        "lift flex flex-col gap-4 rounded-[16px] border border-border bg-card p-4 sm:flex-row sm:items-center sm:gap-5",
        canJoin(info) && "border-primary/50 ring-1 ring-primary/30",
        (ended || info.status === "cancelled") && "bg-card/60",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div aria-hidden="true" className="flex w-12 shrink-0 flex-col items-center gap-1 border-e border-border pe-4 text-center leading-none">
          <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{wd}</span>
          <span className={cn("font-display text-[24px] font-semibold", ended && "text-muted-foreground")}>{day}</span>
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold uppercase tracking-[0.1em] text-russet">{translate(trackName(l))}</p>
          <Link href={`/learn/lessons/${l.id}`} className="flex min-h-11 items-center font-semibold leading-snug underline-offset-4 hover:underline sm:min-h-0">
            {l.title}
          </Link>
          <p className={cn("text-[14.5px] text-muted-foreground", info.status === "cancelled" && "line-through")}>
            {translate("{{time}} ET · {{durationMin}} min", { time: formatTime(l.time), durationMin: l.durationMin })}
          </p>
          {l.session === "rescheduled" && l.rescheduledFrom ? (
            <p className="text-[13.5px] text-warning-fg">{translate("Moved from {{when}}", { when: formatSession(l.rescheduledFrom.date, l.rescheduledFrom.time) })}</p>
          ) : null}
        </div>
      </div>
      <div className="sm:w-[230px] sm:shrink-0">
        {ended ? (
          <Link
            href={`/learn/lessons/${l.id}#recap`}
            className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-primary underline-offset-4 hover:underline"
          >
            {translate("Read the recap")}{" "}<ArrowRight className="directional-icon size-4" aria-hidden="true" />
          </Link>
        ) : (
          <JoinClassButton lesson={l} learnerId={learnerId} now={now} size="md" className="sm:items-stretch [&_button]:w-full" />
        )}
      </div>
    </li>
  );
}
