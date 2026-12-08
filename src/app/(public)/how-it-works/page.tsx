import type { Metadata } from "next";
import Link from "next/link";
import { ExampleTag } from "@/components/shared/example";
import { EnrollCta } from "@/components/public/enroll-cta";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/misc";
import { FAQ, PILOT } from "@/content/pilot";

export const metadata: Metadata = { title: "How it works" };

const steps = [
  {
    n: "1",
    t: "Register",
    d: "Sign in with your email, add your child’s first name and age band, and choose a group. It takes about three minutes, and you can save and come back.",
    link: { href: "/courses", label: "See both courses" },
  },
  {
    n: "2",
    t: "Pay and get confirmed",
    example: true,
    d: `You’ll see the fee (${PILOT.feeLabel} ${PILOT.currency} for both tracks), bank transfer details and a payment reference. The instructor confirms payment by hand ${PILOT.paymentWindow}. Until then the enrollment shows as pending.`,
    link: { href: "/courses#fee-h", label: "Fee and what it covers" },
  },
  {
    n: "3",
    t: "Join the classroom",
    d: "Once confirmed, create a short classroom code in your family area. Your child types it on the Student sign-in screen and both tracks open together.",
  },
  {
    n: "4",
    t: "Practise between classes",
    d: `Two live classes a week, plus ${PILOT.practice}: Arabic word games, a reading task and the daily Qur’an story.`,
    link: { href: "/courses/arabic", label: "Example Arabic lesson" },
  },
  {
    n: "5",
    t: "Get teacher feedback",
    d: "Every assignment gets one clear next step from the teacher, such as “Listen to the example again, then try the first sound.” No scores and no rankings.",
    link: { href: "/courses/quran", label: "How reading feedback works" },
  },
];

export default function HowItWorksPage() {
  return (
    <div className="container-marketing pt-6 lg:pt-10">
      <div className="flex max-w-[760px] flex-col gap-3">
        <h1 className="font-display text-[36px] font-semibold leading-tight sm:text-[52px]">How the pilot works</h1>
        <p className="text-[18px] text-muted-foreground">
          From sign-up to the first piece of feedback, in five steps. Parents handle enrollment and payment, and children get a
          calm classroom of their own.
        </p>
      </div>
      <ol className="mt-10 grid gap-4 lg:grid-cols-5">
        {steps.map((s) => (
          <li key={s.n} className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-5">
            <span className="grid size-10 place-items-center rounded-full bg-primary font-display text-lg font-semibold text-white" aria-hidden="true">
              {s.n}
            </span>
            <h2 className="font-display text-[22px] font-semibold">
              <span className="sr-only">Step {s.n}: </span>
              {s.t}
            </h2>
            <p className="text-[15px] text-muted-foreground">
              {s.d}
              {"example" in s && s.example ? <ExampleTag /> : null}
            </p>
            {s.link ? (
              <Link href={s.link.href} className="mt-auto text-[15px] font-medium text-primary underline underline-offset-4">
                {s.link.label}
              </Link>
            ) : null}
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap items-center gap-4">
        <EnrollCta />
        <Link href="/sign-in?role=student" className="inline-flex h-12 items-center px-2 font-medium underline underline-offset-4">
          Already have a classroom code?
        </Link>
      </div>
      <section aria-labelledby="faq-h" className="mt-16 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <h2 id="faq-h" className="font-display text-[32px] font-semibold">
          Details for parents
        </h2>
        <Accordion type="multiple" className="rounded-[18px] border border-border bg-card px-5 sm:px-7">
          {FAQ.map((f, i) => (
            <AccordionItem key={f.q} value={`f${i}`}>
              <AccordionTrigger>{f.q}</AccordionTrigger>
              <AccordionContent>{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </div>
  );
}
