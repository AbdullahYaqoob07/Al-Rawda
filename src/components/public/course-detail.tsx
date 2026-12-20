import { getTranslations } from "@/lib/i18n/server";
import Link from "next/link";
import { TrackIconTile } from "@/components/brand/track-icons";
import { Breadcrumb } from "@/components/public/breadcrumb";
import { EnrollCta } from "@/components/public/enroll-cta";
import { SplitWords, introDelay } from "@/components/public/split-words";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { PILOT } from "@/content/pilot";

export async function CourseDetail({
  track,
  title,
  lede,
  overview,
  example,
  assessment,
  faq,
}: {
  track: "arabic" | "quran";
  title: string;
  lede: string;
  overview: string[];
  example: React.ReactNode;
  assessment: { label: string; weight: number; detail: string }[];
  faq: { q: string; a: string }[];
}) {
  const translate = await getTranslations();
  return (
    <div className="container-marketing pt-4 lg:pt-6">
      <div className="intro-rise">
        <Breadcrumb items={[{ label: translate("Home"), href: "/" }, { label: translate("Courses"), href: "/courses" }, { label: title }]} />
      </div>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,340px)] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6 sm:gap-8">
          <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <TrackIconTile track={track} className="intro-rise max-sm:size-16 max-sm:[&>svg]:size-10" />
            <div className="flex flex-col gap-2">
              <h1 className="intro-words font-display text-[38px] font-semibold leading-tight sm:text-[52px]" style={introDelay(140)}>
                <SplitWords text={title} />
              </h1>
              <p className="intro-focus text-[18px] text-muted-foreground" style={introDelay(420)}>
                {lede}
              </p>
            </div>
          </header>
          <section aria-labelledby="overview-h" className="flex flex-col gap-3">
            <h2 id="overview-h" data-reveal="words" className="font-display text-[28px] font-semibold">
              <SplitWords text={translate("Overview")} />
            </h2>
            {overview.map((p) => (
              <p key={p} data-reveal="focus" className="max-w-[680px]">
                {p}
              </p>
            ))}
          </section>
          {example}
          <section aria-labelledby="assess-h" className="flex flex-col gap-3">
            <h2 id="assess-h" data-reveal="words" className="font-display text-[28px] font-semibold">
              <SplitWords text={translate("Assessment")} />
            </h2>
            <p data-reveal="focus" className="max-w-[680px] text-muted-foreground">
              {translate("The {{title}} grade is a weighted average of the categories below, on a scale from A (Excellent) to E (Needs support). It appears on the weekly report with the teacher’s comments.", { title })}{" "}
              <Link href="/how-it-works#grading" className="font-medium text-foreground underline underline-offset-4">
                {translate("Grade scale")}
              </Link>
            </p>
            <ul className="grid gap-3 sm:grid-cols-3">
              {assessment.map((a) => (
                <li key={a.label} data-reveal="up" className="flex flex-col gap-1.5 card-surface p-4">
                  <span className="font-display text-[28px] font-semibold leading-none">{a.weight}%</span>
                  <span className="font-semibold">{a.label}</span>
                  <span className="text-[14.5px] text-muted-foreground">{a.detail}</span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="faq-h" className="flex flex-col gap-3">
            <h2 id="faq-h" data-reveal="words" className="font-display text-[28px] font-semibold">
              <SplitWords text={translate("Questions")} />
            </h2>
            <Accordion data-reveal="rows" type="single" collapsible className="card-surface px-4 sm:px-5">
              {faq.map((f, i) => (
                <AccordionItem key={f.q} value={`f${i}`}>
                  <AccordionTrigger>{f.q}</AccordionTrigger>
                  <AccordionContent>{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        </div>
        <aside aria-label={translate("Enrollment summary")} className="intro-rise lg:sticky lg:top-6 lg:self-start" style={introDelay(560)}>
          <div className="flex flex-col gap-4 card-surface p-4 sm:p-5">
            <h2 className="font-display text-xl font-semibold">{translate("Course details")}</h2>
            <dl className="grid grid-cols-[minmax(4.75rem,1fr)_2fr] gap-x-3 gap-y-2 text-[15px]">
              <dt className="text-muted-foreground">{translate("Ages")}</dt>
              <dd>{PILOT.ages}</dd>
              <dt className="text-muted-foreground">{translate("Length")}</dt>
              <dd>{translate("{{weeks}} weeks", { weeks: PILOT.weeks })}</dd>
              <dt className="text-muted-foreground">{translate("Schedule")}</dt>
              <dd>
                {translate(PILOT.classPattern)}
              </dd>
              <dt className="text-muted-foreground">{translate("Classes")}</dt>
              <dd>{translate("Live on Google Meet, 45 minutes")}</dd>
              <dt className="text-muted-foreground">{translate("Reports")}</dt>
              <dd>{translate("Weekly, with grades and comments")}</dd>
              <dt className="text-muted-foreground">{translate("Access")}</dt>
              <dd>{translate("Classroom stays open two weeks after the last class")}</dd>
              <dt className="text-muted-foreground">{translate("Fee")}</dt>
              <dd>
                {translate("{{fee}} covers Arabic and Qur’an", { fee: `${PILOT.feeLabel} ${PILOT.currency}` })}
              </dd>
            </dl>
            <EnrollCta className="w-full" />
          </div>
        </aside>
      </div>
    </div>
  );
}
