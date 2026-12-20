import { getTranslations } from "@/lib/i18n/server";
import { Trans } from "@/lib/i18n/trans";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, GraduationCap, KeyRound } from "lucide-react";
import { EmailLinkForm } from "@/components/auth/email-link-form";
import { StudentCodeForm } from "@/components/auth/student-code-form";
import { SignedInNotice } from "@/components/auth/signed-in-notice";
import { DEMO } from "@/lib/fixtures";
import { safeNext } from "@/lib/utils";
import { authUi } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("Sign in") };
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const translate = await getTranslations();
  const sp = await searchParams;
  const role = sp.role === "teacher" || sp.role === "student" ? sp.role : null;
  const next = sp.next ?? null;
  const auth = authUi();

  return (
    <div className="container-marketing pb-8 pt-6 lg:pt-10">
      <div className="mx-auto flex max-w-[760px] flex-col gap-6">
        <SignedInNotice />
        {!role ? (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="font-display text-[34px] font-semibold leading-tight sm:text-[44px]">{translate("Choose how to sign in")}</h1>
              <p className="text-muted-foreground">{translate("Teachers use their invited work email. Students use the classroom code from a parent.")}</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {[
                { r: "teacher", title: "Teacher", sub: "Use your work email", Icon: GraduationCap },
                { r: "student", title: "Student", sub: "Use your classroom code", Icon: KeyRound },
              ].map(({ r, title, sub, Icon }) => (
                <li key={r}>
                  <Link
                    href={`/sign-in?role=${r}${next ? `&next=${encodeURIComponent(next)}` : ""}`}
                    className="group flex min-h-40 flex-col justify-between gap-6 rounded-[18px] border-[1.5px] border-[#cdb9a1] bg-card p-6 transition-colors duration-[var(--dur-2)] hover:border-foreground/60"
                  >
                    <span className="grid size-14 place-items-center rounded-[14px] bg-syrup text-russet">
                      <Icon className="size-7" aria-hidden="true" />
                    </span>
                    <span className="flex items-end justify-between gap-3">
                      <span className="flex flex-col">
                        <span className="font-display text-[28px] font-semibold">{translate(title)}</span>
                        <span className="text-muted-foreground">{translate(sub)}</span>
                      </span>
                      <ArrowRight className="directional-icon size-6 text-primary transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-[15px] text-muted-foreground">
              <Trans
                defaults="Parents and guardians manage enrollment from the <family>family area</family>, linked from the Student panel."
                components={{ family: <Link href="/family/sign-in" className="font-medium text-foreground underline underline-offset-4" /> }}
              />
            </p>
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 self-start font-medium underline underline-offset-4">
              <ArrowLeft className="directional-icon size-4" aria-hidden="true" />{" "}{translate("Back to home")}
            </Link>
          </>
        ) : (
          <>
            <Link
              href={`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`}
              className="inline-flex min-h-11 items-center gap-2 self-start font-medium underline underline-offset-4"
            >
              <ArrowLeft className="directional-icon size-4" aria-hidden="true" />{" "}{translate("Back to role selection")}
            </Link>
            <div className="rounded-[20px] border border-border bg-card p-6 sm:p-10">
              <div className="mb-6 flex flex-col gap-2">
                <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">{role === "teacher" ? translate("Teacher") : translate("Student")}</p>
                <h1 className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
                  {role === "teacher" ? translate("Sign in to teach") : translate("Enter your classroom")}
                </h1>
                {next ? (
                  <p className="text-[15px] text-muted-foreground">{translate("Sign in to continue to the page you opened.")}</p>
                ) : null}
              </div>
              {role === "teacher" ? (
                <EmailLinkForm
                  role="teacher"
                  label={translate("Work email")}
                  next={safeNext(next, "/teach", "/teach")}
                  demoEmail={DEMO.teacherEmail}
                  demoHint={translate("Teacher accounts are invited. The demo teacher is {{email}}.", { email: DEMO.teacherEmail })}
                  auth={auth}
                />
              ) : (
                <StudentCodeForm demo={auth.mode==="demo"} next={next} />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
