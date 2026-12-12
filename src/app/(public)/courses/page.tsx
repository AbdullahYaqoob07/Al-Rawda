import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { CourseCard } from "@/components/public/course-card";
import { EnrollCta } from "@/components/public/enroll-cta";
import { Badge } from "@/components/ui/badge";
import { PILOT } from "@/content/pilot";

export const metadata: Metadata = { title: "Courses" };

const outcomes = {
  arabic: [
    "Recognize and pronounce about 20 everyday words",
    "Build short sentences with هٰذَا (this is)",
    "Read words written with full vowel marks",
  ],
  quran: [
    "Read letters with the three short vowels accurately",
    "Read the opening verses of Al-Fātiḥa with the teacher",
    "Know a short Qur’an story for every day of the course",
  ],
};

export default function CoursesPage() {
  return (
    <div className="container-marketing pt-6 lg:pt-10">
      <div className="flex max-w-[760px] flex-col gap-3">
        <Badge tone="positive" className="self-start">
          Enrollment open
        </Badge>
        <h1 className="font-display text-[36px] font-semibold leading-tight sm:text-[52px]">Two subjects, one enrollment</h1>
        <p className="text-[18px] text-muted-foreground">
          Arabic and Qur’an are taught together for children aged {PILOT.ages}, by the same teacher and in the same group. The{" "}
          {PILOT.feeLabel} fee covers both subjects for {PILOT.weeks} weeks.
        </p>
      </div>

      <div className="stagger mt-10 grid gap-6 lg:grid-cols-2">
        {(["arabic", "quran"] as const).map((t) => (
          <section key={t} aria-labelledby={`${t}-h`} className="flex flex-col gap-5">
            <CourseCard
              track={t}
              title={t === "arabic" ? "Arabic" : "Qur’an"}
              href={`/courses/${t}`}
              headingLevel={2}
              description={
                t === "arabic"
                  ? "Vocabulary, pronunciation and first sentences, with a weekly live class and short exercises between classes."
                  : "Reading assessed by the teacher every week, plus a short Qur’an story with its reference for each day."
              }
            />
            <div className="rounded-[16px] border border-border bg-card p-5">
              <h3 id={`${t}-h`} className="font-sans text-[15px] font-semibold uppercase tracking-wider text-muted-foreground">
                By the end of the course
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
              {PILOT.feeLabel} {PILOT.currency} for both subjects
            </h2>
            <p className="text-muted-foreground">
              {PILOT.weeks} weeks · {PILOT.classPattern} · {PILOT.paymentMethod}.
            </p>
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
