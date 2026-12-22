import { getTranslations } from "@/lib/i18n/server";
import Link from "next/link";
import { EnrollLink } from "@/components/public/enroll-link";
import { SignedInLanguage } from "@/components/shared/language-switch";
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
      ["Enroll your child", "/family/enroll"],
      ["Family sign-in", "/family/sign-in"],
      ["Student sign-in", "/sign-in?role=student"],
      ["Demo access", "/demo"],
    ],
  },
];

export async function SiteFooter() {
  const translate = await getTranslations();
  return (
    <footer className="mt-6 overflow-hidden bg-foreground text-[#f2e4d2]">
      <div className="container-marketing grid gap-6 py-6 lg:grid-cols-[1.3fr_2.7fr]">
        <div className="flex flex-col gap-3">
          <Link href="/" className="flex items-center gap-2.5 self-start rounded-[10px]" aria-label={translate("Al Rawda home")}>
            <span className="grid size-10 place-items-center rounded-[10px] bg-[#fff9ef]">
              <LogoMark className="h-7 w-8" />
            </span>
            <span className="font-display text-[22px] font-semibold text-white">{translate("Al Rawda")}</span>
          </Link>
          <p className="max-w-[34ch] text-[15px] leading-6 text-[#e2c7a2]">
            {translate("An online school teaching Arabic and Qur’an to children aged {{ages}}, in small live classes on Google Meet.", { ages: PILOT.ages })}
          </p>
          <ul className="flex flex-col gap-1.5 text-[15px] text-[#e2c7a2]">
            <li>{translate("Classes Tuesday and Thursday, {{timezone}}", { timezone: translate(PILOT.timezoneLabel) })}</li>
            <li>
              <a href="mailto:hello@alrawda.example" className="transition-colors duration-[var(--dur-2)] hover:text-[#fff9ef]">
                hello@alrawda.example
              </a>
            </li>
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={translate(col.title)} className="flex flex-col gap-3">
              <h2 className="font-sans text-[13px] font-medium text-[#cfae8c]">{translate(col.title)}</h2>
              <ul className="flex flex-col gap-2.5 text-[15px]">
                {col.links.map(([label, href]) => (
                  <li key={href}>
                    {href === "/family/enroll" ? (
                      <EnrollLink className="transition-colors duration-[var(--dur-2)] hover:text-[#fff9ef]">{translate(label)}</EnrollLink>
                    ) : (
                      <Link href={href} className="transition-colors duration-[var(--dur-2)] hover:text-[#fff9ef]">
                        {translate(label)}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="container-marketing">
        <div className="flex flex-col gap-2 border-t border-white/15 py-4 text-[13px] text-[#cfae8c] sm:flex-row sm:items-center sm:justify-between">
          <p>{translate("© {{year}} Al Rawda. All rights reserved.", { year: new Date().getFullYear() })}</p>
          <p>{translate("Arabic and Qur’an for children, taught live.")}</p>
          <SignedInLanguage />
        </div>
      </div>
    </footer>
  );
}
