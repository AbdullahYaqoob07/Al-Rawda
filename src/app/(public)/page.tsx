import { getTranslations } from "@/lib/i18n/server";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardCheck, FileBarChart2, MonitorPlay, PencilLine, ShieldCheck } from "lucide-react";
import heroImage from "../../../public/images/hero-classroom.png";
import { CourseCard } from "@/components/public/course-card";
import { EnrollCta } from "@/components/public/enroll-cta";
import { SampleWord } from "@/components/public/sample-word";
import { SplitWords, introDelay } from "@/components/public/split-words";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { FAQ, PILOT } from "@/content/pilot";

const HERO_ALT = "A girl in a cream headscarf takes notes during an online class at her desk, with a Qur’an resting on a wooden stand beside her.";

const WEEK = [
  {
    Icon: MonitorPlay,
    t: "Live classes",
    d: "Arabic on Tuesdays and Qur’an on Thursdays, 45 minutes each on Google Meet. Students join from their classroom with one button.",
  },
  {
    Icon: PencilLine,
    t: "Practice",
    d: "{{practice}}: vocabulary exercises, a reading task and the daily Qur’an story.",
  },
  {
    Icon: ClipboardCheck,
    t: "Marked work",
    d: "Homework, quizzes and recitation are marked, each with a written comment from the teacher.",
  },
  {
    Icon: FileBarChart2,
    t: "Weekly report",
    d: "At the end of each week parents receive a report with a grade for each subject, attendance and the teacher’s comments.",
  },
];

export default async function HomePage() {
  const translate = await getTranslations();
  return (
    <>
      {/* Hero */}
      <section aria-labelledby="hero-title" className="container-marketing">
        <div className="grid items-center gap-6 pb-8 pt-4 lg:grid-cols-[minmax(0,43fr)_minmax(0,57fr)] lg:gap-10 lg:pb-12">
          <div className="hero-copy flex flex-col gap-4 lg:gap-5">
            <h1
              id="hero-title"
              className="intro-words font-display text-[clamp(2.25rem,7vw,3.5rem)] font-semibold leading-[1.05] tracking-[-0.02em] lg:text-[clamp(3.25rem,4.4vw,4.25rem)]"
              style={introDelay(180)}
            >
              <SplitWords text={translate("Live Arabic and Qur’an classes for children")} />
            </h1>
            <p className="intro-focus max-w-[40ch] text-[18px] leading-[1.6] text-muted-foreground sm:text-[19px]" style={introDelay(760)}>
              {translate("Small groups with one teacher on Google Meet, practice between classes, and a written report every week.")}
            </p>
            <div className="intro-rise flex flex-wrap items-center gap-x-5 gap-y-2" style={introDelay(920)}>
              <EnrollCta label={translate("Enroll your child")} className="h-12 px-6 text-base" />
              <Link
                href="#courses"
                className="inline-flex min-h-11 items-center text-[17px] font-semibold underline decoration-foreground/30 underline-offset-[6px] transition-[text-decoration-color] duration-[var(--dur-2)] hover:decoration-foreground"
              >
                {translate("View courses")}
              </Link>
            </div>
          </div>

          <div className="relative aspect-[3/2] w-full">
            <div aria-hidden="true" className="hero-photo-shadow absolute inset-0 rounded-xl shadow-[0_40px_80px_-48px_rgba(73,35,16,0.7)]" />
            <div className="hero-photo-frame absolute inset-0 overflow-hidden rounded-xl bg-syrup">
              <div className="hero-depth absolute inset-0">
                <Image
                  src={heroImage}
                  alt={translate(HERO_ALT)}
                  fill
                  priority
                  placeholder="blur"
                  sizes="(min-width: 1344px) 760px, (min-width: 1024px) 58vw, 100vw"
                  className="hero-photo-img object-cover object-[60%_45%]"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Courses */}
      <section id="courses" aria-labelledby="courses-title" className="section-spacing scroll-mt-6 border-y border-border/70 bg-[#faf5ec]">
        <div className="container-marketing">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="flex max-w-[640px] flex-col gap-2">
              <h2 id="courses-title" data-reveal="words" className="font-display text-[34px] font-semibold leading-tight tracking-[-0.01em] sm:text-[42px]">
                <SplitWords text={translate("Two subjects, one enrollment")} />
              </h2>
              <p data-reveal="focus" className="text-muted-foreground">{translate("Every student takes Arabic and Qur’an together, with the same teacher and the same group.")}</p>
            </div>
            <Link data-reveal="right" href="/courses" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
              {translate("Compare the courses")}{" "}<ArrowRight className="directional-icon size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 sm:gap-4">
            <div data-reveal="up" className="grid">
              <CourseCard
                track="arabic"
                title={translate("Arabic")}
                href="/courses/arabic"
                description={translate("Vocabulary, pronunciation and sentence building from first words, with listening and picture exercises between classes.")}
              />
            </div>
            <div data-reveal="up" className="grid">
              <CourseCard
                track="quran"
                title={translate("Qur’an")}
                href="/courses/quran"
                description={translate("Reading with correct vowels and joining, assessed by the teacher every week, plus a short Qur’an story for each day.")}
              />
            </div>
          </div>
          <p data-reveal="focus" className="mt-3 text-[15px] text-muted-foreground">
            {translate("{{fee}} covers both subjects for {{weeks}} weeks.", { fee: PILOT.feeLabel, weeks: PILOT.weeks })}{" "}
            <Link href="/courses#fee-h" className="font-medium text-foreground underline underline-offset-4">
              {translate("What’s included")}
            </Link>
          </p>
        </div>
      </section>

      {/* A week at Al Rawda */}
      <section
        aria-labelledby="week-title"
        className="section-spacing bg-primary text-primary-foreground"
      >
        <div className="container-marketing">
          <div className="flex max-w-[680px] flex-col gap-3">
            <h2 id="week-title" data-reveal="words" className="font-display text-[32px] font-semibold leading-tight text-[#fff9ef] sm:text-[40px]">
              <SplitWords text={translate("A week at Al Rawda")} />
            </h2>
          </div>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {WEEK.map(({ Icon, t, d }) => (
              <li key={t} data-reveal="tilt" className="grid">
                <div className="flex flex-col gap-2 rounded-xl border border-white/20 bg-primary-hover p-4">
                  <div className="flex items-center gap-2.5">
                    <Icon className="size-5 shrink-0 text-syrup" aria-hidden="true" />
                    <h3 className="font-sans text-[17px] font-semibold text-primary-foreground">{translate(t)}</h3>
                  </div>
                  <p className="text-[15px] leading-6 text-accent">{translate(d, { practice: translate(PILOT.practice) })}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Progress and reports */}
      <section aria-labelledby="progress-title" className="container-marketing section-spacing">
        <div className="grid items-center gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10">
          <div className="flex flex-col gap-4">
            <h2 id="progress-title" data-reveal="words" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              <SplitWords text={translate("Clear grades, and a record of every mark")} />
            </h2>
            <p data-reveal="focus" className="text-muted-foreground">
              {translate("Each subject has a grade from A to E, calculated from homework, quizzes, recitation and class participation. Students and parents can open any report and see exactly how it was worked out.")}
            </p>
            <ul data-reveal="rows" className="mt-2 flex flex-col gap-3">
              {[
                { Icon: FileBarChart2, t: "Weekly report with a written comment for each subject" },
                { Icon: CalendarDays, t: "Full marks history, week by week, with the teacher’s feedback" },
                { Icon: ShieldCheck, t: "Visible only to your family and the teacher. Students are not ranked." },
              ].map(({ Icon, t }) => (
                <li key={t} className="flex gap-3">
                  <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{translate(t)}</span>
                </li>
              ))}
            </ul>
            <Link data-reveal="up" href="/how-it-works#grading" className="mt-2 inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-primary underline-offset-4 hover:underline">
              {translate("How grades are calculated")}{" "}<ArrowRight className="directional-icon size-4" aria-hidden="true" />
            </Link>
          </div>
          <SampleReport />
        </div>
      </section>

      {/* Sample */}
      <section aria-labelledby="sample-title" className="section-spacing border-y border-border bg-[#eadcc5]">
        <div className="container-marketing">
          <div className="mb-4 flex max-w-[68ch] flex-col gap-2">
            <h2 id="sample-title" data-reveal="words" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              <SplitWords text={translate("Inside the classroom")} />
            </h2>
            <p data-reveal="focus" className="text-muted-foreground">
              {translate("Each word is shown with full vowel marks and its meaning. Students press Play to hear it, choose an answer and see straight away whether it is right. Exercises are marked automatically and count toward the Arabic grade.")}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div data-reveal="zoom" className="grid">
              <SampleWord />
            </div>
            <figure data-reveal="right" className="card-surface flex flex-col gap-3 p-4 sm:p-5">
              <h3 className="font-display text-xl font-semibold">{translate("From the daily story")}</h3>
              <blockquote className="flex flex-col gap-4">
                <p className="font-display text-[24px] leading-snug">
                  {translate("“The ant called out to the others: hurry into your homes, so the great army does not step on you without knowing.”")}
                </p>
                <p className="text-muted-foreground">
                  {translate("Sulayman heard the ant, smiled, and thanked Allah for the gift of understanding. Each story takes about three minutes to read and ends with one question to discuss at home.")}
                </p>
              </blockquote>
              <figcaption className="mt-auto flex flex-col gap-2 text-sm text-muted-foreground">
                <span>{translate("Retelling based on Surah An-Naml 27:18–19")}</span>
                <Link href="/courses/quran#story-sample" className="inline-flex min-h-11 items-center self-start font-medium text-primary underline underline-offset-4">
                  {translate("Read the full story")}
                </Link>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="container-marketing section-spacing pb-0">
        <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr] lg:gap-10">
          <div className="flex flex-col gap-3">
            <h2 id="faq-title" data-reveal="words" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              <SplitWords text={translate("Questions from parents")} />
            </h2>
            <p data-reveal="focus" className="text-muted-foreground">
              {translate("Anything else?")}{" "}
              <Link href="/how-it-works" className="font-medium text-foreground underline underline-offset-4">
                {translate("Read the full guide")}
              </Link>
              .
            </p>
          </div>
          <Accordion data-reveal="rows" type="single" collapsible className="card-surface px-4 sm:px-5">
            {FAQ.map((f, i) => (
              <AccordionItem key={f.q} value={`faq-${i}`}>
                <AccordionTrigger>{translate(f.q)}</AccordionTrigger>
                <AccordionContent>{translate(f.a)}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

    </>
  );
}

/** Static illustration of the weekly report students and parents receive. */
async function SampleReport() {
  const translate = await getTranslations();
  const rows = [
    { s: "Arabic", p: 92, g: "A", l: "Excellent", bars: [["Homework", 90], ["Quizzes", 94], ["Participation", 90]] as const },
    { s: "Qur’an", p: 84, g: "B", l: "Very good", bars: [["Recitation", 80], ["Reading tasks", 90], ["Participation", 95]] as const },
  ];
  return (
    <figure data-reveal="report" className="relative">
      <div className="card-surface flex flex-col gap-4 p-4 sm:p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-start gap-2">
          <div>
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-russet">{translate("Weekly report")}</p>
            <p className="font-display text-[24px] font-semibold leading-tight">{translate("Week 2")}</p>
            <p className="text-[14px] text-muted-foreground">{translate("Attendance: 4 of 4 classes")}</p>
          </div>
          <div className="text-end">
            <p className="font-display text-[34px] font-semibold leading-none">88%</p>
            <p className="mt-1 max-w-[13ch] text-[14px] text-muted-foreground sm:max-w-none">{translate("Overall · B, Very good")}</p>
          </div>
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {rows.map((r, ri) => (
            <li key={r.s} className="flex flex-col gap-2 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{translate(r.s)}</span>
                <span className="flex items-center gap-2 text-[14.5px]">
                  <span className="font-display text-[20px] font-semibold">{r.p}%</span>
                  <span className="inline-flex items-baseline gap-1.5">
                    <span className="font-display text-[18px] font-semibold">{r.g}</span>
                    <span className="text-[13.5px] text-muted-foreground">{translate(r.l)}</span>
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {r.bars.map(([label, v], bi) => (
                  <div key={label} className="flex flex-col gap-1.5">
                    <span className="text-[12.5px] text-muted-foreground">{translate(label)}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className="report-bar block h-full rounded-full"
                        style={
                          {
                            width: `${v}%`,
                            background: r.s === "Arabic" ? "var(--series-arabic)" : "var(--series-quran)",
                            "--bar": ri * r.bars.length + bi,
                          } as React.CSSProperties
                        }
                      />
                    </span>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <blockquote className="text-[15px] leading-6">
          {translate("“Confident with {{word}} sentences this week. In Qur’an, keep the kasra short and even.”", { word: "هٰذَا" })}
          <footer className="mt-1 text-[13.5px] text-muted-foreground">{translate("Teacher’s comment")}</footer>
        </blockquote>
      </div>
    </figure>
  );
}
