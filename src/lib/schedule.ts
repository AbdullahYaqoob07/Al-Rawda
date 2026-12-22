import { PILOT } from "@/content/pilot";
import { dateLocale, formatYmd, formatTime, toCohortDate } from "./dates";
import type { Lesson } from "./types";

/** Learners can join this many minutes before the start time. */
export const JOIN_EARLY_MIN = 10;

/** Offset (ms) of `tz` from UTC at the given instant. */
function tzOffsetMs(at: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - at.getTime();
}

/** The real instant of a cohort-local date and "HH:MM" (DST-safe). */
export function cohortInstant(ymd: string, hhmm: string, tz: string = PILOT.timezone): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - tzOffsetMs(new Date(guess), tz);
  // Re-check once in case the guess crossed a DST boundary.
  return new Date(guess - tzOffsetMs(new Date(first), tz));
}

export type JoinStatus = "live" | "joinable" | "upcoming" | "ended" | "cancelled";

export interface JoinInfo {
  status: JoinStatus;
  startsAt: Date;
  endsAt: Date;
  opensAt: Date;
}

/**
 * Whether a learner can join a class right now. The teacher can open a class
 * early ("open"); otherwise the button unlocks 10 minutes before the start and
 * stays available until the scheduled end.
 */
export function joinInfo(l: Lesson, now: Date = new Date()): JoinInfo {
  const startsAt = cohortInstant(l.date, l.time);
  const endsAt = new Date(startsAt.getTime() + l.durationMin * 60_000);
  const opensAt = new Date(startsAt.getTime() - JOIN_EARLY_MIN * 60_000);
  const base = { startsAt, endsAt, opensAt };
  if (l.session === "cancelled") return { status: "cancelled", ...base };
  if (l.session === "completed") return { status: "ended", ...base };
  if (l.session === "open") return { status: "live", ...base };
  const t = now.getTime();
  if (t >= startsAt.getTime() && t <= endsAt.getTime()) return { status: "live", ...base };
  if (t >= opensAt.getTime() && t < startsAt.getTime()) return { status: "joinable", ...base };
  if (t > endsAt.getTime()) return { status: "ended", ...base };
  return { status: "upcoming", ...base };
}

export function canJoin(info: JoinInfo) {
  return info.status === "live" || info.status === "joinable";
}

/** "in 2 days", "in 3 hours", "in 12 minutes", "now". */
export function relativeUntil(target: Date, now: Date = new Date()) {
  const ms = target.getTime() - now.getTime();
  const arabic = dateLocale() === "ar" ? new Intl.RelativeTimeFormat("ar-u-nu-latn", { numeric: "auto" }) : null;
  if (ms <= 30_000) return arabic ? "الآن" : "now";
  const min = Math.round(ms / 60_000);
  if (arabic && min < 60) return arabic.format(min, "minute");
  if (min < 60) return `in ${min} minute${min === 1 ? "" : "s"}`;
  const hours = Math.round(min / 60);
  if (arabic && hours < 24) return arabic.format(hours, "hour");
  if (hours < 24) return `in ${hours} hour${hours === 1 ? "" : "s"}`;
  const today = toCohortDate(now);
  const day = toCohortDate(target);
  const days = Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);
  if (arabic) return arabic.format(days, "day");
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

/** Short label for when the join button unlocks. */
export function opensLabel(info: JoinInfo, now: Date = new Date()) {
  const sameDay = toCohortDate(info.opensAt) === toCohortDate(now);
  const time = formatTime(
    new Intl.DateTimeFormat("en-GB", { timeZone: PILOT.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(info.opensAt),
  );
  if (dateLocale() === "ar") {
    return sameDay ? `يُفتح الساعة ${time}` : `يُفتح ${formatYmd(toCohortDate(info.opensAt), { weekday: "short", month: "short", day: "numeric" })}، ${time}`;
  }
  return sameDay ? `Opens at ${time} ET` : `Opens ${formatYmd(toCohortDate(info.opensAt), { weekday: "short", month: "short", day: "numeric" })}, ${time} ET`;
}
