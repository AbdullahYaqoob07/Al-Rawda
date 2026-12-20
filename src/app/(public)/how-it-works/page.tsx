import { getLocale, getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import { EnrollCta } from "@/components/public/enroll-cta";
import { SplitWords, introDelay } from "@/components/public/split-words";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { FAQ, PILOT } from "@/content/pilot";
import { CATEGORY_WEIGHTS, GRADE_SCALE, KIND_LABEL, TRACK_LABEL } from "@/lib/grades";
import type { AssessmentKind, Track } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("How it works") };
}

const steps = [
  {
    n: "1",
    t: "Enroll",
    d: "Sign in with your email, add your child’s first name and age band, and choose a class group. It takes about three minutes, and you can save and finish later.",
    link: { href: "/courses", label: "See both courses" },
  },
  {
    n: "2",
    t: "Pay and get confirmed",
    d: "The fee is {{fee}} for both subjects. Pay by bank transfer using the reference shown. The teacher confirms payment {{window}} and the classroom opens.",
    link: { href: "/courses#fee-h", label: "What the fee covers" },
  },
  {
    n: "3",
    t: "Open the classroom",
    d: "Create a classroom code in your family area. Your child enters it on the Student sign-in page and sees both subjects, the class schedule and their grades.",
  },
  {
    n: "4",
    t: "Attend live classes",
    d: "Two 45-minute classes a week on Google Meet. Your child presses Join class on the schedule. It unlocks 10 minutes before the class starts.",
    link: { href: "/courses/arabic", label: "Example Arabic lesson" },
  },
  {
    n: "5",
    t: "Marks and reports",
    d: "Homework, quizzes and recitation are marked with a written comment. Each week ends with a report showing the grade in each subject, attendance and the teacher’s comments.",
    link: { href: "#grading", label: "How grades are calculated" },
  },
];

export default async function HowItWorksPage() {
  const translate = await getTranslations();
  const locale = await getLocale();
  return (
    <div className="container-marketing pt-4 lg:pt-6">
      <div className="flex max-w-[760px] flex-col gap-3">
        <p className="intro-rise text-sm font-semibold uppercase tracking-[0.14em] text-russet">{translate("For parents")}</p>
        <h1 className="intro-words font-display text-[36px] font-semibold leading-tight sm:text-[52px]" style={introDelay(100)}>
          <SplitWords text={translate("How Al Rawda works")} />
        </h1>
        <p className="intro-focus text-[18px] text-muted-foreground" style={introDelay(420)}>
          {translate("From enrollment to the first weekly report. Parents manage enrollment, payment and classroom access; students have their own classroom for lessons, classes and grades.")}
        </p>
      </div>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s) => (
          <li key={s.n} data-reveal="up" className="grid">
            <div className="card-surface flex flex-col gap-2 p-4">
              <span className="grid size-10 place-items-center rounded-full bg-primary font-display text-lg font-semibold text-white" aria-hidden="true">
                {s.n}
              </span>
              <h2 className="font-display text-[22px] font-semibold">
                <span className="sr-only">{translate("Step {{number}}:", { number: s.n })}{" "}</span>
                {translate(s.t)}
              </h2>
              <p className="text-[15px] text-muted-foreground">
                {translate(s.d, { fee: `${PILOT.feeLabel} ${PILOT.currency}`, window: translate(PILOT.paymentWindow) })}
              </p>
              {s.link ? (
                <Link href={s.link.href} className="mt-auto text-[15px] font-medium text-primary underline underline-offset-4">
                  {translate(s.link.label)}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      <div data-reveal="up" className="mt-5 flex flex-wrap items-center gap-3">
        <EnrollCta />
        <Link href="/sign-in?role=student" className="inline-flex h-12 items-center px-2 font-medium underline underline-offset-4">
          {translate("Already have a classroom code?")}
        </Link>
      </div>

      <section id="grading" aria-labelledby="grading-h" className="card-surface mt-8 scroll-mt-8 p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr] lg:gap-8">
          <div className="flex flex-col gap-3">
            <p data-reveal="eyebrow" className="text-sm font-semibold uppercase tracking-[0.14em] text-russet">{translate("Assessment")}</p>
            <h2 id="grading-h" data-reveal="words" className="font-display text-[30px] font-semibold leading-tight sm:text-[36px]">
              <SplitWords text={translate("How grades are calculated")} />
            </h2>
            <p data-reveal="focus" className="text-muted-foreground">
              {translate("Every piece of marked work counts toward the subject it belongs to. Each subject grade is a weighted average of its categories, and the overall grade is the average of the two subjects. Daily stories are for reading and discussion and are not graded.")}
            </p>
          </div>
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {(Object.keys(CATEGORY_WEIGHTS) as Track[]).map((t) => (
                <div key={t} data-reveal="zoom" className="border-t border-border pt-3">
                  <h3 className="font-sans text-[16px] font-semibold">{translate(TRACK_LABEL[t])}</h3>
                  <dl className="mt-3 flex flex-col gap-2 text-[15px]">
                    {(Object.entries(CATEGORY_WEIGHTS[t]) as [AssessmentKind, number][]).map(([k, w]) => (
                      <div key={k} className="flex items-center justify-between gap-3">
                        <dt className="text-muted-foreground">{k === "homework" && t === "quran" ? translate("Reading tasks") : translate(KIND_LABEL[k])}</dt>
                        <dd className="font-semibold tabular-nums">{Math.round(w * 100)}%</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
            <div data-reveal="up" className="relative overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-[15px]">
                <caption className="sr-only">{translate("Grade scale")}</caption>
                <thead className="bg-muted/50 text-start text-[12.5px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">{translate("Grade")}</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">{translate("Percentage")}</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">{translate("Meaning")}</th>
                  </tr>
                </thead>
                <tbody>
                  {GRADE_SCALE.map((g, i) => (
                    <tr key={g.letter} className="border-t border-border">
                      <th scope="row" className="px-4 py-2.5 text-start font-display text-[18px] font-semibold">{g.letter}</th>
                      <td className="px-4 py-2.5 tabular-nums">
                        {i === 0 ? "90–100" : i === GRADE_SCALE.length - 1 ? translate("Below {{number}}", { number: GRADE_SCALE[i - 1].min }) : `${g.min}–${GRADE_SCALE[i - 1].min - 1}`}
                      </td>
                      <td className="px-4 py-2.5">
                        {locale === "ar" ? g.arabic : (
                          <>
                            {g.label}{" "}
                            <span lang="ar" dir="rtl" className="ms-1 font-arabic text-muted-foreground">{g.arabic}</span>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-h" className="mt-8 grid gap-4 lg:grid-cols-[0.8fr_1.2fr] lg:gap-8">
        <h2 id="faq-h" data-reveal="words" className="font-display text-[32px] font-semibold">
          <SplitWords text={translate("Questions from parents")} />
        </h2>
        <Accordion data-reveal="rows" type="multiple" className="card-surface px-4 sm:px-5">
          {FAQ.map((f, i) => (
            <AccordionItem key={f.q} value={`f${i}`}>
              <AccordionTrigger>{translate(f.q)}</AccordionTrigger>
              <AccordionContent>{translate(f.a)}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </div>
  );
}
