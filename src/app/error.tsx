"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";

export default function ErrorBoundary({ reset }: { error: Error; reset: () => void }) {
  const { t: translate } = useTranslation();
  return (
    <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
      <div role="alert" className="flex max-w-[560px] flex-col items-start gap-4 rounded-[20px] border border-border bg-card p-8">
        <h1 className="font-display text-[30px] font-semibold">{translate("Something went wrong on this page")}</h1>
        <p className="text-muted-foreground">{translate("Your saved work is kept in this browser. Try again, or go back to a safe place.")}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={reset} className="inline-flex min-h-11 items-center rounded-[12px] bg-primary px-5 font-semibold text-white">
            {translate("Try again")}
          </button>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-[12px] border border-input px-5 font-semibold">
            {translate("Home")}
          </Link>
        </div>
      </div>
    </main>
  );
}
