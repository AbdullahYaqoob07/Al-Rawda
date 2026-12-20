"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Original mark: a sprout rising over an open book. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 44" className={cn("h-10 w-11", className)} aria-hidden="true" focusable="false">
      {/* sprout */}
      <path d="M24 24V12" stroke="#002F1C" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M24 15c-1-5.2-5-8.4-10.6-8.2.2 5.6 4.3 9.2 10.6 8.2Z" fill="#2E6B47" />
      <path d="M24 12.5c.8-5.8 4.9-9.6 11-9.6-.1 6.2-4.4 10.2-11 9.6Z" fill="#002F1C" />
      {/* open book */}
      <path
        d="M24 27.5c-5.6-3.6-12.3-4.6-20-3.4v14.6c7.7-1.2 14.4-.2 20 3.4 5.6-3.6 12.3-4.6 20-3.4V24.1c-7.7-1.2-14.4-.2-20 3.4Z"
        fill="#FFF9EF"
        stroke="#492310"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M24 27.5v14.6" stroke="#492310" strokeWidth="2.2" />
      <path d="M9 29.2c3.9-.4 7.4.2 10.6 1.6M9 33.4c3.9-.4 7.4.2 10.6 1.6M39 29.2c-3.9-.4-7.4.2-10.6 1.6M39 33.4c-3.9-.4-7.4.2-10.6 1.6" stroke="#B08B6A" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ href = "/", className, label = "Al Rawda home" }: { href?: string; className?: string; label?: string }) {
  const { t: translate } = useTranslation();
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 rounded-lg", className)} aria-label={translate(label)}>
      <LogoMark />
      <span className="font-display text-[28px] font-semibold leading-none tracking-[-0.01em] text-foreground">
        {translate("Al Rawda")}
      </span>
    </Link>
  );
}
