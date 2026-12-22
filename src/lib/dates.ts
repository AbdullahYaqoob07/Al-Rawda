import { PILOT } from "@/content/pilot";

const TZ = PILOT.timezone;

/**
 * Language for the dates and times people read. LocaleProvider sets it in the browser only:
 * on the server this module is shared by every request, so there it always stays English.
 */
let locale: "en" | "ar" = "en";
export function setDateLocale(next: "en" | "ar") {
  if (typeof window !== "undefined") locale = next;
}
export const dateLocale = () => locale;
/** Arabic month and day names with Western digits, like the rest of the Arabic interface. */
const tag = () => (locale === "ar" ? "ar-u-nu-latn" : "en-US");
const eastern = () => (locale === "ar" ? "بالتوقيت الشرقي" : "ET");

/** YYYY-MM-DD for "now" in the cohort timezone (midnight rollover follows the cohort, spec 12). */
export function cohortToday(now: Date = new Date()): string {
  return toCohortDate(now);
}

export function toCohortDate(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12));
  return dt.toISOString().slice(0, 10);
}

export function dayOfWeek(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

export function formatYmd(ymd: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric" }) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat(tag(), { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}

/** A class time expressed as cohort-local date + "HH:MM". */
export function formatSession(ymd: string, time: string) {
  return `${formatYmd(ymd, { weekday: "short", month: "short", day: "numeric" })} · ${formatTime(time)} ${eastern()}`;
}

export function formatTime(time: string) {
  const [hh, mm] = time.split(":").map(Number);
  const h12 = ((hh + 11) % 12) + 1;
  const half = locale === "ar" ? (hh >= 12 ? "م" : "ص") : hh >= 12 ? "PM" : "AM";
  return `${h12}:${String(mm).padStart(2, "0")} ${half}`;
}

export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat(tag(), {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  }).format(new Date(iso)) + ` ${eastern()}`;
}

/** Just the clock time of an instant, in the cohort timezone. */
export function formatClock(iso: string) {
  return new Intl.DateTimeFormat(tag(), { hour: "numeric", minute: "2-digit", timeZone: TZ }).format(new Date(iso));
}

export function isValidYmd(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
