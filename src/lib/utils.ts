import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Only allow same-origin, area-scoped destinations after sign-in (spec 01). */
export function safeNext(next: string | null | undefined, allowedPrefix: string, fallback: string) {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  if (next !== allowedPrefix && !next.startsWith(allowedPrefix + "/") && !next.startsWith(allowedPrefix + "?")) {
    return fallback;
  }
  return next;
}

export function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 0 }).format(cents / 100);
}
