import { getTranslations } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "@/components/ui/icons";
import { AdultAuthForm } from "@/components/auth/adult-auth-form";
import { SignedInNotice } from "@/components/auth/signed-in-notice";
import { DEMO } from "@/lib/fixtures";
import { safeNext } from "@/lib/utils";
import { authUi } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations();
  return { title: translate("Sign in") };
}

export default async function FamilySignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const translate = await getTranslations();
  const sp = await searchParams;
  const next = safeNext(sp.next, "/family", "/family");
  const enrolling = next.startsWith("/family/enroll");
  const teacher = sp.role === "teacher" || safeNext(sp.next, "/teach", "") !== "";
  const demoEmail = teacher ? DEMO.teacherEmail : DEMO.familyEmail;
  const auth = authUi();
  return (
    <div className="container-marketing pt-4 lg:pt-6">
      <div className="mx-auto flex max-w-[640px] flex-col gap-4">
        <SignedInNotice next={sp.next} />
        <Link href={sp.next ? `/sign-in?next=${encodeURIComponent(sp.next)}` : "/sign-in"} className="inline-flex min-h-11 items-center gap-2 self-start font-medium underline underline-offset-4">
          <ArrowLeft className="directional-icon size-4" aria-hidden="true" />{" "}{translate("Back to role selection")}
        </Link>
        <div className="rounded-[20px] border border-border bg-card p-5 sm:p-6">
          <div className="mb-4 flex flex-col gap-2">
            <h1 className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              {enrolling ? translate("Sign in to enroll") : teacher ? translate("Teacher sign-in") : translate("Sign in")}
            </h1>
            <p className="text-muted-foreground">
              {teacher
                ? translate("Sign in with the email the school invited. First time here? Choose “Forgot password?” to set your password.")
                : enrolling
                ? translate("Use your email to start the enrollment. You can save it and come back later.")
                : translate("See enrollment status, payment instructions and the class schedule, or create a classroom code for your child.")}
            </p>
          </div>
          <AdultAuthForm
            label={translate("Your email")}
            next={sp.next}
            auth={auth}
            newHint={teacher ? undefined : "New to Al Rawda? You’ll need an account to enroll."}
            demoEmail={demoEmail}
            demoHint={teacher ? translate("The sample teacher account is {{email}}.", { email: demoEmail }) :
              translate("The sample family ({{email}}) has one confirmed and one pending learner. Any other email starts an empty family so you can enroll from scratch.", { email: DEMO.familyEmail })
            }
          />
        </div>
      </div>
    </div>
  );
}
