import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardCheck, FileBarChart2, MonitorPlay, PencilLine, ShieldCheck } from "lucide-react";
import heroImage from "../../../public/images/hero-classroom.png";
import { CourseCard } from "@/components/public/course-card";
import { EnrollCta } from "@/components/public/enroll-cta";
import { SampleWord } from "@/components/public/sample-word";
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
    d: `${PILOT.practice.charAt(0).toUpperCase()}${PILOT.practice.slice(1)}: vocabulary exercises, a reading task and the daily Qur’an story.`,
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

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section aria-labelledby="hero-title" className="container-marketing">
        <div className="grid items-center gap-10 pb-14 pt-4 lg:grid-cols-[minmax(0,40fr)_minmax(0,60fr)] lg:gap-14 lg:pb-24 lg:pt-8">
          <div className="stagger flex flex-col gap-6 lg:gap-8">
            <h1
              id="hero-title"
              className="font-display text-[42px] font-semibold leading-[1.05] tracking-[-0.02em] sm:text-[56px] lg:text-[clamp(52px,4.4vw,68px)]"
            >
              Live Arabic and Qur’an classes for children
            </h1>
            <p className="max-w-[40ch] text-[18px] leading-[1.6] text-muted-foreground sm:text-[19px]">
              Small groups with one teacher on Google Meet, practice between classes, and a written report every week.
            </p>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              <EnrollCta label="Enroll your child" className="h-14 px-8 text-[17px]" />
              <Link
                href="#courses"
                className="inline-flex min-h-11 items-center text-[17px] font-semibold underline decoration-foreground/30 underline-offset-[6px] transition-[text-decoration-color] duration-[var(--dur-2)] hover:decoration-foreground"
              >
                View courses
              </Link>
            </div>
          </div>

          <div className="relative aspect-[3/2] w-full overflow-hidden rounded-[28px] bg-syrup shadow-[0_40px_80px_-48px_rgba(73,35,16,0.7)]">
            <Image
              src={heroImage}
              alt={HERO_ALT}
              fill
              priority
              placeholder="blur"
              sizes="(min-width: 1344px) 760px, (min-width: 1024px) 58vw, 100vw"
              className="object-cover object-[60%_45%] motion-safe:animate-[hero-drift_1.6s_var(--ease-out)_both]"
            />
          </div>
        </div>
      </section>

      {/* Courses */}
      <section id="courses" aria-labelledby="courses-title" className="mt-14 scroll-mt-6 border-y border-border/70 bg-[#faf5ec] py-14 lg:mt-20 lg:py-20">
        <div className="container-marketing">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="flex max-w-[640px] flex-col gap-2">
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-russet">Courses</p>
              <h2 id="courses-title" className="font-display text-[34px] font-semibold leading-tight tracking-[-0.01em] sm:text-[42px]">
                Two subjects, one enrollment
              </h2>
              <p className="text-muted-foreground">Every student takes Arabic and Qur’an together, with the same teacher and the same group.</p>
            </div>
            <Link href="/courses" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
              Compare the courses <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="stagger mt-7 grid gap-5 md:grid-cols-2 lg:gap-8">
            <CourseCard
              track="arabic"
              title="Arabic"
              href="/courses/arabic"
              description="Vocabulary, pronunciation and sentence building from first words, with listening and picture exercises between classes."
            />
            <CourseCard
              track="quran"
              title="Qur’an"
              href="/courses/quran"
              description="Reading with correct vowels and joining, assessed by the teacher every week, plus a short Qur’an story for each day."
            />
          </div>
          <p className="mt-5 text-[15px] text-muted-foreground">
            {PILOT.feeLabel} covers both subjects for {PILOT.weeks} weeks.{" "}
            <Link href="/courses#fee-h" className="font-medium text-foreground underline underline-offset-4">
              What’s included
            </Link>
          </p>
        </div>
      </section>

      {/* A week at Al Rawda */}
      <section
        aria-labelledby="week-title"
        className="bg-primary bg-[radial-gradient(900px_420px_at_88%_-12%,rgba(236,217,191,0.16),transparent_65%),radial-gradient(700px_380px_at_-8%_110%,rgba(138,69,38,0.22),transparent_60%)] py-16 text-[#f6ecdc] lg:py-24"
      >
        <div className="container-marketing">
          <div className="flex max-w-[680px] flex-col gap-3">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#dcbc92]">How each week works</p>
            <h2 id="week-title" className="font-display text-[32px] font-semibold leading-tight text-[#fff9ef] sm:text-[40px]">
              Two live classes, short practice on other days, and a report at the end of the week
            </h2>
          </div>
          <ol className="stagger mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WEEK.map(({ Icon, t, d }, i) => (
              <li
                key={t}
                className="lift relative flex flex-col gap-3 rounded-[18px] border border-white/12 bg-white/[0.045] p-5 hover:border-white/25 hover:bg-white/[0.07]"
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-[12px] bg-[#ecd9bf] text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-[28px] font-semibold text-[#86a693]" aria-hidden="true">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="font-sans text-[17px] font-semibold text-[#fff9ef]">{t}</h3>
                <p className="text-[15px] leading-6 text-[#cddbd0]">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Progress and reports */}
      <section aria-labelledby="progress-title" className="container-marketing py-16 lg:py-24">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-russet">Grades and reports</p>
            <h2 id="progress-title" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              Clear grades, and a record of every mark
            </h2>
            <p className="text-muted-foreground">
              Each subject has a grade from A to E, calculated from homework, quizzes, recitation and class participation. Students
              and parents can open any report and see exactly how it was worked out.
            </p>
            <ul className="mt-2 flex flex-col gap-3">
              {[
                { Icon: FileBarChart2, t: "Weekly report with a written comment for each subject" },
                { Icon: CalendarDays, t: "Full marks history, week by week, with the teacher’s feedback" },
                { Icon: ShieldCheck, t: "Visible only to your family and the teacher. Students are not ranked." },
              ].map(({ Icon, t }) => (
                <li key={t} className="flex gap-3">
                  <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <Link href="/how-it-works#grading" className="mt-2 inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-primary underline-offset-4 hover:underline">
              How grades are calculated <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <SampleReport />
        </div>
      </section>

      {/* Sample */}
      <section aria-labelledby="sample-title" className="border-y border-[#d9c7ad] bg-[#eadcc5] py-16 lg:py-24">
        <div className="container-marketing grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-russet">Inside the classroom</p>
            <h2 id="sample-title" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              A practice exercise
            </h2>
            <p className="text-muted-foreground">
              Each word is shown with full vowel marks and its meaning. Students press Play to hear it, choose an answer and see
              straight away whether it is right. Exercises are marked automatically and count toward the Arabic grade.
            </p>
            <SampleWord />
          </div>
          <figure className="flex flex-col gap-4 rounded-[22px] border border-border bg-card p-6 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-russet">From the daily story</p>
            <blockquote className="flex flex-col gap-4">
              <p className="font-display text-[24px] leading-snug">
                “The ant called out to the others: hurry into your homes, so the great army does not step on you without
                knowing.”
              </p>
              <p className="text-muted-foreground">
                Sulayman heard the ant, smiled, and thanked Allah for the gift of understanding. Each story takes about three
                minutes to read and ends with one question to discuss at home.
              </p>
            </blockquote>
            <figcaption className="text-sm text-muted-foreground">Retelling based on Surah An-Naml 27:18–19</figcaption>
            <Link href="/courses/quran#story-sample" className="font-medium text-primary underline underline-offset-4">
              Read the full story
            </Link>
          </figure>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="container-marketing pt-16 lg:pt-24">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="flex flex-col gap-3">
            <h2 id="faq-title" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              Questions from parents
            </h2>
            <p className="text-muted-foreground">
              Anything else?{" "}
              <Link href="/how-it-works" className="font-medium text-foreground underline underline-offset-4">
                Read the full guide
              </Link>
              .
            </p>
          </div>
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

/** Static illustration of the weekly report students and parents receive. */
function SampleReport() {
  const rows = [
    { s: "Arabic", p: 92, g: "A", l: "Excellent", bars: [["Homework", 90], ["Quizzes", 94], ["Participation", 90]] as const },
    { s: "Qur’an", p: 84, g: "B", l: "Very good", bars: [["Recitation", 80], ["Reading tasks", 90], ["Participation", 95]] as const },
  ];
  return (
    <figure className="relative">
      <div aria-hidden="true" className="absolute inset-x-6 -bottom-3 top-6 rounded-[22px] border border-border bg-card/60" />
      <div className="relative flex flex-col gap-5 rounded-[22px] border border-border bg-card p-6 shadow-[0_30px_60px_-40px_rgba(73,35,16,0.55)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-russet">Weekly report</p>
            <p className="font-display text-[24px] font-semibold leading-tight">Week 2</p>
            <p className="text-[14px] text-muted-foreground">Attendance: 4 of 4 classes</p>
          </div>
          <div className="text-right">
            <p className="font-display text-[34px] font-semibold leading-none">88%</p>
            <p className="mt-1 text-[14px] text-muted-foreground">Overall · B, Very good</p>
          </div>
        </div>
        <ul className="flex flex-col gap-4">
          {rows.map((r) => (
            <li key={r.s} className="flex flex-col gap-3 rounded-[16px] bg-background/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{r.s}</span>
                <span className="flex items-center gap-2 text-[14.5px]">
                  <span className="font-display text-[20px] font-semibold">{r.p}%</span>
                  <span className="inline-flex items-baseline gap-1.5">
                    <span className="font-display text-[18px] font-semibold">{r.g}</span>
                    <span className="text-[13.5px] text-muted-foreground">{r.l}</span>
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {r.bars.map(([label, v]) => (
                  <div key={label} className="flex flex-col gap-1.5">
                    <span className="text-[12.5px] text-muted-foreground">{label}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${v}%`, background: r.s === "Arabic" ? "var(--series-arabic)" : "var(--series-quran)" }}
                      />
                    </span>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <blockquote className="border-s-2 border-syrup-strong ps-4 text-[15px] leading-6">
          “Confident with{" "}
          <span lang="ar" dir="rtl" className="font-arabic text-[1.15em]">
            هٰذَا
          </span>{" "}
          sentences this week. In Qur’an, keep the kasra short and even.”
          <footer className="mt-1 text-[13.5px] text-muted-foreground">Teacher’s comment</footer>
        </blockquote>
      </div>
    </figure>
  );
}
