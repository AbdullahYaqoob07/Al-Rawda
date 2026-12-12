import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { PILOT } from "@/content/pilot";

const COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: "Courses",
    links: [
      ["Arabic", "/courses/arabic"],
      ["Qur’an", "/courses/quran"],
      ["Compare courses", "/courses"],
      ["Fees", "/courses#fee-h"],
    ],
  },
  {
    title: "School",
    links: [
      ["How it works", "/how-it-works"],
      ["Grades and reports", "/how-it-works#grading"],
      ["Questions from parents", "/#faq-title"],
    ],
  },
  {
    title: "Families",
    links: [
      ["Enroll your child", "/family/sign-in?next=/family/enroll"],
      ["Family sign-in", "/family/sign-in"],
      ["Student sign-in", "/sign-in?role=student"],
    ],
  },
  {
    title: "Teachers",
    links: [
      ["Teacher sign-in", "/sign-in?role=teacher"],
      ["Demo access", "/demo"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 overflow-hidden bg-foreground text-[#f2e4d2]">
      <div className="container-marketing grid gap-12 pb-10 pt-16 lg:grid-cols-[1.3fr_2.7fr] lg:gap-16">
        <div className="flex flex-col gap-5">
          <Link href="/" className="flex items-center gap-2.5 self-start rounded-[10px]" aria-label="Al Rawda home">
            <span className="grid size-10 place-items-center rounded-[10px] bg-[#fff9ef]">
              <LogoMark className="h-7 w-8" />
            </span>
            <span className="font-display text-[22px] font-semibold text-white">Al Rawda</span>
          </Link>
          <p className="max-w-[34ch] text-[15px] leading-6 text-[#e2c7a2]">
            An online school teaching Arabic and Qur’an to children aged {PILOT.ages}, in small live classes on Google Meet.
          </p>
          <ul className="flex flex-col gap-1.5 text-[15px] text-[#e2c7a2]">
            <li>Classes Tuesday and Thursday, {PILOT.timezoneLabel}</li>
            <li>
              <a href="mailto:hello@alrawda.example" className="transition-colors duration-[var(--dur-2)] hover:text-[#fff9ef]">
                hello@alrawda.example
              </a>
            </li>
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="flex flex-col gap-3">
              <h2 className="font-sans text-[13px] font-medium text-[#cfae8c]">{col.title}</h2>
              <ul className="flex flex-col gap-2.5 text-[15px]">
                {col.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="transition-colors duration-[var(--dur-2)] hover:text-[#fff9ef]">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="container-marketing">
        <div className="flex flex-col gap-2 border-t border-white/15 py-6 text-[13px] text-[#cfae8c] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Al Rawda. All rights reserved.</p>
          <p>Arabic and Qur’an for children, taught live.</p>
        </div>
        {/* Oversized wordmark, shown in full. Decorative. */}
        <svg aria-hidden="true" focusable="false" viewBox="0 0 1000 236" className="block w-full select-none pb-8 pt-2">
          <text
            x="500"
            y="214"
            textAnchor="middle"
            textLength="990"
            lengthAdjust="spacingAndGlyphs"
            fill="#5e3119"
            style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 290, letterSpacing: "-0.02em" }}
          >
            Al Rawda
          </text>
        </svg>
      </div>
    </footer>
  );
}
