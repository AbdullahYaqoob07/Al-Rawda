import { getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";
import { StudentCodeForm } from "@/components/auth/student-code-form";
import { SignedInNotice } from "@/components/auth/signed-in-notice";
import { safeNext } from "@/lib/utils";
import { authUi } from "@/server/auth";

function ParentIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="size-10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path fill="#fff7e8" d="M3 33v-4a11 11 0 0 1 18-8.5L26 33Z" />
      <circle cx="14" cy="10" r="6.5" fill="#fff7e8" />
      <path d="M8 10q5 0 7-4 2 3 5 3M10 19l4 5 4-5" />
      <path fill="#efb877" d="M19 34v-1a9 9 0 0 1 18 0v1Z" />
      <circle cx="28" cy="17" r="5.5" fill="#fff7e8" />
      <path d="M23 16q3 1 5-2 2 2.5 5 2M25 25q3 4 6 0" />
    </svg>
  );
}

function BackpackIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="size-10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 8V6a4 3 0 0 1 8 0v2M8 22H4v8q0 3 4 3m24-11h4v8q0 3-4 3" />
      <path fill="#efb877" d="M8 18Q8 7 20 7t12 11v14q0 4-4 4H12q-4 0-4-4Z" />
      <rect x="12" y="21" width="16" height="11" rx="3" fill="#fff7e8" />
      <path d="M12 25h16m-4 0v3" />
      <rect x="17" y="12" width="6" height="4" rx="1" fill="#fff7e8" />
    </svg>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("Sign in") };
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const translate = await getTranslations();
  const sp = await searchParams;
  const role = sp.role === "student" ? sp.role : null;
  const next = sp.next ?? null;
  // Each card keeps the destination only if that account can open it.
  const studentNext = safeNext(next, "/learn", "");
  const adultNext = safeNext(next, "/family", "") || safeNext(next, "/teach", "");
  const auth = authUi();

  return (
    <div className="container-marketing pt-4 lg:pt-6">
      <div className="mx-auto flex max-w-[640px] flex-col gap-4">
        <SignedInNotice next={sp.next} />
        {!role ? (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="font-display text-[34px] font-semibold leading-tight sm:text-[44px]">{translate("Choose how to sign in")}</h1>
              <p className="text-muted-foreground">{translate("Parents use their email. Students use a classroom code.")}</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {[
                { r: "family", title: "Parent", sub: "Use your email", Icon: ParentIcon },
                { r: "student", title: "Student", sub: "Use your classroom code", Icon: BackpackIcon },
              ].map(({ r, title, sub, Icon }) => (
                <li key={r}>
                  <Link
                    href={r === "family" ? `/family/sign-in${adultNext ? `?next=${encodeURIComponent(adultNext)}` : ""}` : `/sign-in?role=student${studentNext ? `&next=${encodeURIComponent(studentNext)}` : ""}`}
                    className="group flex min-h-36 flex-col justify-between gap-4 rounded-[18px] border-[1.5px] border-[#cdb9a1] bg-card p-6 transition-colors duration-[var(--dur-2)] hover:border-foreground/60"
                  >
                    <span className="grid size-14 place-items-center rounded-[14px] bg-syrup text-russet">
                      <Icon />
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
            <p className="text-muted-foreground">
              {translate("Teaching at Al Rawda?")}{" "}
              <Link href="/family/sign-in?role=teacher" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">
                {translate("Go to teacher sign-in")}
              </Link>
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
            <div className="rounded-[20px] border border-border bg-card p-5 sm:p-6">
              <div className="mb-4 flex flex-col gap-2">
                <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">{translate("Student")}</p>
                <h1 className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
                  {translate("Enter your classroom")}
                </h1>
                {studentNext ? (
                  <p className="text-[15px] text-muted-foreground">{translate("Sign in to continue to the page you opened.")}</p>
                ) : null}
              </div>
              <StudentCodeForm demo={auth.mode === "demo"} next={next} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
