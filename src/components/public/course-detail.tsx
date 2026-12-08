import { TrackIconTile } from "@/components/brand/track-icons";
import { Breadcrumb } from "@/components/public/breadcrumb";
import { EnrollCta } from "@/components/public/enroll-cta";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { ExampleNotice, ExampleTag } from "@/components/shared/example";
import { PILOT } from "@/content/pilot";

export function CourseDetail({
  track,
  title,
  lede,
  overview,
  example,
  faq,
}: {
  track: "arabic" | "quran";
  title: string;
  lede: string;
  overview: string[];
  example: React.ReactNode;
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
            <h2 className="font-display text-xl font-semibold">Pilot details</h2>
            <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-3 text-[15px]">
              <dt className="text-muted-foreground">Ages</dt>
              <dd>{PILOT.ages}</dd>
              <dt className="text-muted-foreground">Length</dt>
              <dd>{PILOT.weeks} weeks</dd>
              <dt className="text-muted-foreground">Schedule</dt>
              <dd>
                {PILOT.classPattern}
                <ExampleTag />
              </dd>
              <dt className="text-muted-foreground">Access</dt>
              <dd>Classroom stays open two weeks after the last class</dd>
              <dt className="text-muted-foreground">Fee</dt>
              <dd>
                <strong>{PILOT.feeLabel} {PILOT.currency}</strong>
                <ExampleTag /> covers Arabic and Qur’an
              </dd>
            </dl>
            <ExampleNotice>
              <strong>Example values.</strong> Fee and class times are illustrative for this demo, not real enrollment terms.
              Payment would be by bank transfer, confirmed by the instructor.
            </ExampleNotice>
            <EnrollCta className="w-full" />
          </div>
        </aside>
      </div>
    </div>
  );
}
