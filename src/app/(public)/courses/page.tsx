import type { Metadata } from "next";
import Link from "next/link";
import { ExampleNotice, ExampleTag } from "@/components/shared/example";
import { Check } from "lucide-react";
import { CourseCard } from "@/components/public/course-card";
import { EnrollCta } from "@/components/public/enroll-cta";
import { Badge } from "@/components/ui/badge";
import { PILOT } from "@/content/pilot";

export const metadata: Metadata = { title: "Courses" };

const outcomes = {
  arabic: [
    "Recognise and say about 20 everyday words",
    "Build short sentences with هٰذَا (this is)",
    "Listen, match and read words with full vowel marks",
  ],
  quran: [
    "Read letters with short vowels clearly",
    "Start reading short verses with a teacher",
    "Read a short, referenced Qur’an story every day",
  ],
};

export default function CoursesPage() {
  return (
    <div className="container-marketing pt-6 lg:pt-10">
      <div className="flex max-w-[760px] flex-col gap-3">
        <Badge tone="positive" className="self-start">
          Pilot enrollment open
        </Badge>
        <h1 className="font-display text-[36px] font-semibold leading-tight sm:text-[52px]">Two courses, one enrollment</h1>
        <p className="text-[18px] text-muted-foreground">
          Arabic and Qur’an are taught side by side for children aged {PILOT.ages}. The {PILOT.feeLabel}
          <ExampleTag /> pilot fee covers both
          tracks for {PILOT.weeks} weeks. You don’t choose one or the other.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {(["arabic", "quran"] as const).map((t) => (
          <section key={t} aria-labelledby={`${t}-h`} className="flex flex-col gap-5">
            <CourseCard
              track={t}
              title={t === "arabic" ? "Arabic" : "Qur’an"}
              href={`/courses/${t}`}
              headingLevel={2}
              description={
                t === "arabic"
                  ? "Words, sounds and first sentences through picture cards, listening games and a weekly live class."
                  : "Teacher-led reading with gentle feedback, plus a daily Qur’an story to read and talk about."
              }
            />
            <div className="rounded-[16px] border border-border bg-card p-5">
              <h3 id={`${t}-h`} className="font-sans text-[15px] font-semibold uppercase tracking-wider text-muted-foreground">
                By the end of the pilot
              </h3>
              <ul className="mt-3 flex flex-col gap-2">
                {outcomes[t].map((o) => (
                  <li key={o} className="flex gap-2.5">
                    <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{o}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>

      <section aria-labelledby="fee-h" className="mt-12 rounded-[20px] border border-border bg-card p-6 sm:p-10">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex flex-col gap-2">
            <h2 id="fee-h" className="font-display text-[28px] font-semibold">
              {PILOT.feeLabel} {PILOT.currency} for both tracks
              <ExampleTag />
            </h2>
            <p className="text-muted-foreground">
              {PILOT.weeks} weeks · {PILOT.classPattern} · {PILOT.paymentMethod}.
            </p>
            <ExampleNotice className="mt-1" />
          </div>
          <div className="flex flex-wrap gap-3">
            <EnrollCta />
            <Link href="/how-it-works" className="inline-flex h-12 items-center px-2 font-medium underline underline-offset-4">
              How enrollment works
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
