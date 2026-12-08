import Link from "next/link";
import { ExampleTag } from "@/components/shared/example";
import { ArrowRight, CalendarDays, MessageSquareText, UsersRound, Wallet } from "lucide-react";
import { HeroScene } from "@/components/public/hero-scene";
import { CourseCard } from "@/components/public/course-card";
import { EnrollCta } from "@/components/public/enroll-cta";
import { SampleWord } from "@/components/public/sample-word";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { FAQ, PILOT } from "@/content/pilot";

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section aria-labelledby="hero-title" className="container-marketing">
        <div className="grid items-center gap-8 pb-10 pt-4 lg:grid-cols-[42fr_58fr] lg:gap-12 lg:pb-16 lg:pt-6">
          <div className="flex flex-col gap-6 lg:gap-8">
            <h1
              id="hero-title"
              className="font-display text-[44px] font-semibold leading-[1.04] tracking-[-0.02em] sm:text-[58px] lg:text-[clamp(60px,5.1vw,80px)]"
            >
              <span className="lg:block lg:whitespace-nowrap">Arabic and Qur’an</span>{" "}
              <span className="lg:block">for young</span> <span className="lg:block">learners</span>
            </h1>
            <p className="max-w-[30ch] text-[19px] leading-[1.5] text-muted-foreground sm:text-[21px]">
              Online lessons and playful practice for children up to age 12.
            </p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                href="#courses"
                className="inline-flex h-14 items-center gap-3 rounded-full bg-primary px-8 text-[17px] font-semibold text-primary-foreground transition-colors duration-[var(--dur-1)] hover:bg-primary-hover"
              >
                Explore courses
                <ArrowRight className="size-5" aria-hidden="true" />
              </Link>
              <Link
                href="/how-it-works"
                className="text-[17px] font-medium underline decoration-1 underline-offset-[6px] hover:decoration-2"
              >
                How it works
              </Link>
            </div>
          </div>
          <div className="relative">
            <div className="relative aspect-[1.15/1] w-full overflow-hidden rounded-[50%_50%_22px_22px/30%_30%_22px_22px] shadow-[0_30px_60px_-34px_rgba(73,35,16,0.55)] sm:aspect-[1.4/1] lg:rounded-[46%_46%_26px_26px/34%_34%_26px_26px]">
              <HeroScene className="absolute inset-0 h-full w-full" />
            </div>
          </div>
        </div>
      </section>

      {/* Courses */}
      <section id="courses" aria-labelledby="courses-title" className="container-marketing scroll-mt-6 pb-6">
        <h2 id="courses-title" className="font-display text-[34px] font-semibold tracking-[-0.01em] sm:text-[42px]">
          Explore our courses
        </h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:mt-8 lg:gap-8">
          <CourseCard
            track="arabic"
            title="Arabic"
            href="/courses/arabic"
            description="Letters, everyday words and first sentences through listening games, picture cards and short live classes."
          />
          <CourseCard
            track="quran"
            title="Qur’an"
            href="/courses/quran"
            description="Guided reading with a teacher, gentle recitation feedback, and a short Qur’an story to read every day."
          />
        </div>
        <p className="mt-5 text-[15px] text-muted-foreground">
          One pilot enrollment of {PILOT.feeLabel}
          <ExampleTag /> covers both courses for {PILOT.weeks} weeks.{" "}
          <Link href="/courses" className="font-medium text-foreground underline underline-offset-4">
            Compare courses
          </Link>
        </p>
      </section>

      {/* How the pilot works */}
      <section aria-labelledby="pilot-title" className="container-marketing mt-16 lg:mt-24">
        <div className="grid gap-10 rounded-[24px] border border-border bg-card px-5 py-10 sm:px-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:p-14">
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-russet">The four-week pilot</p>
            <h2 id="pilot-title" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              A small class, a steady rhythm, and a teacher who reads every answer
            </h2>
            <p className="text-muted-foreground">
              Each week has one live Arabic class and one live Qur’an class, with short practice on other days. Parents
              handle enrollment and payment. Children get a calm classroom with nothing else in it.
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <EnrollCta />
              <Link href="/how-it-works" className="inline-flex h-12 items-center px-2 font-medium underline underline-offset-4">
                Read the full guide
              </Link>
            </div>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              { Icon: UsersRound, t: `Ages ${PILOT.ages}`, d: `Small groups, ${PILOT.groupSize}. No birth dates, only an age band.` },
              { Icon: CalendarDays, t: `${PILOT.weeks} weeks, 2 live classes a week`, d: PILOT.classPattern + ".", example: true },
              { Icon: Wallet, t: `${PILOT.feeLabel} for both tracks`, d: "One enrollment, one fee. Paid by bank transfer and confirmed by the instructor.", example: true },
              { Icon: MessageSquareText, t: "Feedback, never scores", d: "Each piece of work gets one concrete next step from the teacher." },
            ].map(({ Icon, t, d, example }) => (
              <li key={t} className="flex flex-col gap-2 rounded-[16px] border border-border bg-background/60 p-5">
                <Icon className="size-6 text-russet" aria-hidden="true" />
                <h3 className="font-sans text-[16px] font-semibold">
                  {t}
                  {example ? <ExampleTag /> : null}
                </h3>
                <p className="text-[15px] text-muted-foreground">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Sample */}
      <section aria-labelledby="sample-title" className="container-marketing mt-16 lg:mt-24">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-russet">Try a sample</p>
            <h2 id="sample-title" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              What a practice card looks like
            </h2>
            <p className="text-muted-foreground">
              Arabic practice starts with one word, a picture and a choice. Children press Play when they are ready.
              Nothing plays by itself, and the written word is always on screen.
            </p>
            <SampleWord />
          </div>
          <figure className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-russet">From the daily story</p>
            <blockquote className="flex flex-col gap-4">
              <p className="font-display text-[24px] leading-snug">
                “The ant called out to the others: hurry into your homes, so the great army does not step on you without
                knowing.”
              </p>
              <p className="text-muted-foreground">
                Sulayman heard the tiny ant, smiled, and thanked Allah for the gift of understanding. A three-minute
                retelling, followed by one question to talk about together.
              </p>
            </blockquote>
            <figcaption className="text-sm text-muted-foreground">
              Retelling based on Surah An-Naml 27:18–19 · Sample story
            </figcaption>
            <Link href="/courses/quran#story-sample" className="font-medium text-primary underline underline-offset-4">
              Read the full sample story
            </Link>
          </figure>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="container-marketing mt-16 lg:mt-24">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <h2 id="faq-title" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
            Questions families ask
          </h2>
          <Accordion type="single" collapsible className="rounded-[18px] border border-border bg-card px-5 sm:px-7">
            {FAQ.map((f, i) => (
              <AccordionItem key={f.q} value={`faq-${i}`}>
                <AccordionTrigger>{f.q}</AccordionTrigger>
                <AccordionContent>{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </>
  );
}
