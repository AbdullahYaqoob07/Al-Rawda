import { getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "@/components/ui/icons";
import { CourseCard } from "@/components/public/course-card";
import { EnrollCta } from "@/components/public/enroll-cta";
import { SplitWords, introDelay } from "@/components/public/split-words";
import { Badge } from "@/components/ui/badge";
import { PILOT } from "@/content/pilot";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("Courses") };
}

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

export default async function CoursesPage() {
  const translate = await getTranslations();
  return (
    <div className="container-marketing pt-4 lg:pt-6">
      <div className="flex max-w-[760px] flex-col gap-3">
        <Badge tone="positive" className="intro-rise self-start">
          {translate("Enrollment open")}
        </Badge>
        <h1 className="intro-words font-display text-[36px] font-semibold leading-tight sm:text-[52px]" style={introDelay(100)}>
          <SplitWords text={translate("Two subjects, one enrollment")} />
        </h1>
        <p className="intro-focus text-[18px] text-muted-foreground" style={introDelay(480)}>
          {translate("Arabic and Qur’an are taught together for children aged {{ages}}, by the same teacher and in the same group. The {{fee}} fee covers both subjects for {{weeks}} weeks.", { ages: PILOT.ages, fee: PILOT.feeLabel, weeks: PILOT.weeks })}
        </p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {(["arabic", "quran"] as const).map((t) => (
          <div key={t} data-reveal="up" className="grid">
            <CourseCard
              track={t}
              title={t === "arabic" ? translate("Arabic") : translate("Qur’an")}
              href={`/courses/${t}`}
              headingLevel={2}
              description={
                t === "arabic"
                  ? translate("Vocabulary, pronunciation and first sentences, with a weekly live class and short exercises between classes.")
                  : translate("Reading assessed by the teacher every week, plus a short Qur’an story with its reference for each day.")
              }
            >
              <div className="mt-auto border-t border-border pt-3">
                <h3 className="font-sans text-[15px] font-semibold">
                  {translate("By the end of the course")}
                </h3>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {outcomes[t].map((o) => (
                    <li key={o} className="flex gap-2">
                      <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{translate(o)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CourseCard>
          </div>
        ))}
      </div>

      <section data-reveal="fade" aria-labelledby="fee-h" className="card-surface mt-6 p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex flex-col gap-2">
            <h2 id="fee-h" data-reveal="words" className="font-display text-[28px] font-semibold">
              <SplitWords text={translate("{{fee}} for both subjects", { fee: `${PILOT.feeLabel} ${PILOT.currency}` })} />
            </h2>
            <p className="text-muted-foreground">
              {translate("{{weeks}} weeks · {{schedule}} · {{payment}}.", { weeks: PILOT.weeks, schedule: translate(PILOT.classPattern), payment: translate(PILOT.paymentMethod) })}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <EnrollCta />
            <Link href="/how-it-works" className="inline-flex h-12 items-center px-2 font-medium underline underline-offset-4">
              {translate("How enrollment works")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
