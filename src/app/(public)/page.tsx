import { getTranslations } from "@/lib/i18n/server";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, MessageSquareText, ShieldCheck } from "@/components/ui/icons";
import { LiveClassIcon, PracticeIcon, MarkedWorkIcon, ReportIcon } from "@/components/public/week-icons";
import heroImage from "../../../public/images/hero-lesson.webp";
import { CourseCard } from "@/components/public/course-card";
import { EnrollCta } from "@/components/public/enroll-cta";
import { SampleWord } from "@/components/public/sample-word";
import { SplitWords, introDelay } from "@/components/public/split-words";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { FAQ, PILOT } from "@/content/pilot";

const HERO_ALT = "A girl in a green headscarf smiles at her laptop as she takes notes during an online lesson.";

const WEEK = [
  {
    Icon: LiveClassIcon,
    t: "Live classes",
    d: "Children meet for 45 minutes on Google Meet, with Arabic on Tuesdays and Qur’an on Thursdays.",
  },
  {
    Icon: PracticeIcon,
    t: "Practice",
    d: "Between classes, children spend 10–15 minutes a day on vocabulary, reading and a Qur’an story.",
  },
  {
    Icon: MarkedWorkIcon,
    t: "Marked work",
    d: "The teacher grades each assignment, quiz and recitation and leaves a written comment.",
  },
  {
    Icon: ReportIcon,
    t: "Weekly report",
    d: "Parents receive grades for both subjects, attendance and teacher feedback at the end of each week.",
  },
];

export default async function HomePage() {
  const translate = await getTranslations();
  return (
    <>
      {/* Hero */}
      <section aria-labelledby="hero-title" className="container-marketing">
        <div className="grid items-center gap-6 pb-8 pt-4 lg:grid-cols-[minmax(0,43fr)_minmax(0,57fr)] lg:gap-6 lg:pb-8">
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
                  preload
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
          <h2 id="week-title" data-reveal="words" className="font-display text-[32px] font-semibold leading-tight text-card sm:text-[40px]">
            <SplitWords text={translate("A week at Al Rawda")} />
          </h2>
          <ol className="mt-4 grid gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {WEEK.map(({ Icon, t, d }) => (
              <li key={t} data-reveal="up" className="grid grid-cols-[auto_1fr] content-start items-center gap-x-3 gap-y-1 border-white/20 sm:gap-y-2 sm:odd:pe-5 sm:even:border-s sm:even:ps-5 lg:border-s lg:px-5 lg:first:border-0 lg:first:ps-0 lg:last:pe-0">
                <Icon />
                <h3 className="text-lg font-semibold text-card">{translate(t)}</h3>
                <p className="col-start-2 text-[15px] leading-6 text-accent sm:col-span-2">{translate(d)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Progress and reports */}
      <section aria-labelledby="progress-title" className="container-marketing section-spacing">
        <div className="grid items-center gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10">
          <div className="flex flex-col gap-4">
            <h2 id="progress-title" data-reveal="words" className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              <SplitWords text={translate("See how your child is progressing")} />
            </h2>
            <p data-reveal="focus" className="text-muted-foreground">
              {translate("Each weekly report shows how homework, quizzes, recitation and class participation contribute to your child’s A–E grades.")}
            </p>
            <ul data-reveal="rows" className="flex flex-col gap-2.5">
              {[
                { Icon: MessageSquareText, t: "Read the teacher’s comments for each subject." },
                { Icon: CalendarDays, t: "Compare individual marks week by week." },
                { Icon: ShieldCheck, t: "Only your family and the teacher can see the report. Students are never ranked." },
              ].map(({ Icon, t }) => (
                <li key={t} className="flex items-center gap-3">
                  <Icon className="size-8 shrink-0 rounded-lg bg-[#dce7d8] p-1.5 text-primary" aria-hidden="true" />
                  <span>{translate(t)}</span>
                </li>
              ))}
            </ul>
            <Link data-reveal="up" href="/how-it-works#grading" className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-primary/40 px-4 font-semibold text-primary hover:bg-accent">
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
        <div className="mx-auto grid max-w-3xl gap-4">
          <div className="flex flex-col gap-1 text-center">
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
    { s: "Arabic", p: 92, g: "A", l: "Excellent", bars: [["Homework", 90], ["Quizzes", 95], ["Participation", 90]] as const },
    { s: "Qur’an", p: 84, g: "B", l: "Very good", bars: [["Recitation", 80], ["Reading tasks", 90], ["Participation", 90]] as const },
  ];
  return (
    <figure data-reveal="report" className="relative">
      <div className="card-surface overflow-hidden shadow-[0_8px_24px_-16px_#49231055]">
        <div className="flex items-center justify-between gap-2 bg-[#e1ebdc] px-4 py-3 text-primary sm:px-5">
          <div>
            <h3 className="font-display text-xl font-semibold sm:text-2xl">{translate("Weekly report")}</h3>
            <p className="text-sm font-semibold">{translate("Week 2")}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm">
              <CalendarDays aria-hidden="true" className="hidden size-4 sm:block" />
              {translate("Attendance: 4 of 4 classes")}
            </p>
          </div>
          <div className="flex flex-col items-center gap-1 text-center sm:flex-row-reverse sm:gap-3">
            <div className="relative grid size-16 place-items-center text-lg font-bold tabular-nums">
              <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90 fill-none" strokeWidth="5" aria-hidden="true">
                <circle cx="32" cy="32" r="29" stroke="#c2d5bf" />
                <circle cx="32" cy="32" r="29" stroke="#226142" pathLength="100" strokeDasharray="88 100" strokeLinecap="round" />
              </svg>
              <bdi dir="ltr">88%</bdi>
            </div>
            <p className="text-xs font-medium sm:text-sm">{translate("Overall · B, Very good")}</p>
          </div>
        </div>
        <ul className="divide-y divide-border px-4 sm:px-5">
          {rows.map((r, ri) => (
            <li key={r.s} className="flex flex-col gap-2 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{translate(r.s)}</span>
                <span className="flex items-center gap-2 text-[14.5px]">
                  <span dir="ltr" className="text-lg font-semibold tabular-nums">{r.p}%</span>
                  <span className="inline-flex items-baseline gap-1.5">
                    <span className="grid size-6 place-items-center rounded-md bg-accent text-sm font-bold text-primary">{r.g}</span>
                    <span className="text-[13.5px] text-muted-foreground">{translate(r.l)}</span>
                  </span>
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-3 sm:gap-4">
                {r.bars.map(([label, v], bi) => (
                  <div key={label} className="grid grid-cols-[7rem_1fr_auto] items-center gap-2 sm:grid-cols-[1fr_auto] sm:gap-1.5">
                    <span className="text-[13px] text-muted-foreground">{translate(label)}</span>
                    <bdi dir="ltr" className="col-start-3 row-start-1 text-[13px] font-semibold tabular-nums sm:col-start-2">{v}%</bdi>
                    <span className="h-1.5 overflow-hidden rounded-full bg-muted sm:col-span-2">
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
        <div className="mx-4 mb-4 rounded-lg bg-[#f4ead8] px-3 py-2 sm:mx-5">
          <p className="mb-0.5 flex items-center gap-2 text-sm font-semibold text-russet">
            <MessageSquareText className="size-4" aria-hidden="true" />
            {translate("Teacher’s comment")}
          </p>
          <blockquote className="text-[15px] leading-6">
            {translate("“Confident with {{word}} sentences this week. In Qur’an, keep the kasra short and even.”", { word: "هٰذَا" })}
          </blockquote>
        </div>
      </div>
    </figure>
  );
}
