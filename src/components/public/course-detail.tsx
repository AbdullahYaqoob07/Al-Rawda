import Link from "next/link";
import { TrackIconTile } from "@/components/brand/track-icons";
import { Breadcrumb } from "@/components/public/breadcrumb";
import { EnrollCta } from "@/components/public/enroll-cta";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { PILOT } from "@/content/pilot";

export function CourseDetail({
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
  return (
    <div className="container-marketing pt-6 lg:pt-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Courses", href: "/courses" }, { label: title }]} />
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_380px] lg:gap-16">
        <div className="flex min-w-0 flex-col gap-10">
          <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <TrackIconTile track={track} />
            <div className="flex flex-col gap-2">
              <h1 className="font-display text-[38px] font-semibold leading-tight sm:text-[52px]">{title}</h1>
              <p className="text-[18px] text-muted-foreground">{lede}</p>
            </div>
          </header>
          <section aria-labelledby="overview-h" className="flex flex-col gap-3">
            <h2 id="overview-h" className="font-display text-[28px] font-semibold">
              Overview
            </h2>
            {overview.map((p) => (
              <p key={p} className="max-w-[680px]">
                {p}
              </p>
            ))}
          </section>
          {example}
          <section aria-labelledby="assess-h" className="flex flex-col gap-3">
            <h2 id="assess-h" className="font-display text-[28px] font-semibold">
              Assessment
            </h2>
            <p className="max-w-[680px] text-muted-foreground">
              The {title} grade is a weighted average of the categories below, on a scale from A (Excellent) to E (Needs support). It
              appears on the weekly report with the teacher’s comments.{" "}
              <Link href="/how-it-works#grading" className="font-medium text-foreground underline underline-offset-4">
                Grade scale
              </Link>
            </p>
            <ul className="stagger grid gap-3 sm:grid-cols-3">
              {assessment.map((a) => (
                <li key={a.label} className="flex flex-col gap-1.5 rounded-[16px] border border-border bg-card p-4">
                  <span className="font-display text-[28px] font-semibold leading-none">{a.weight}%</span>
                  <span className="font-semibold">{a.label}</span>
                  <span className="text-[14.5px] text-muted-foreground">{a.detail}</span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="faq-h" className="flex flex-col gap-3">
            <h2 id="faq-h" className="font-display text-[28px] font-semibold">
              Questions
            </h2>
            <Accordion type="single" collapsible className="rounded-[18px] border border-border bg-card px-5 sm:px-7">
              {faq.map((f, i) => (
                <AccordionItem key={f.q} value={`f${i}`}>
                  <AccordionTrigger>{f.q}</AccordionTrigger>
                  <AccordionContent>{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        </div>
        <aside aria-label="Enrollment summary" className="lg:sticky lg:top-6 lg:self-start">
          <div className="flex flex-col gap-4 rounded-[18px] border border-border bg-card p-6">
            <h2 className="font-display text-xl font-semibold">Course details</h2>
            <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-3 text-[15px]">
              <dt className="text-muted-foreground">Ages</dt>
              <dd>{PILOT.ages}</dd>
              <dt className="text-muted-foreground">Length</dt>
              <dd>{PILOT.weeks} weeks</dd>
              <dt className="text-muted-foreground">Schedule</dt>
              <dd>
                {PILOT.classPattern}
              </dd>
              <dt className="text-muted-foreground">Classes</dt>
              <dd>Live on Google Meet, 45 minutes</dd>
              <dt className="text-muted-foreground">Reports</dt>
              <dd>Weekly, with grades and comments</dd>
              <dt className="text-muted-foreground">Access</dt>
              <dd>Classroom stays open two weeks after the last class</dd>
              <dt className="text-muted-foreground">Fee</dt>
              <dd>
                <strong>{PILOT.feeLabel} {PILOT.currency}</strong> covers Arabic and Qur’an
              </dd>
            </dl>
            <EnrollCta className="w-full" />
          </div>
        </aside>
      </div>
    </div>
  );
}
