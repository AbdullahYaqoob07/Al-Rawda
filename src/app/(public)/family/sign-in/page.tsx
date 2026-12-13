import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { EmailLinkForm } from "@/components/auth/email-link-form";
import { SignedInNotice } from "@/components/auth/signed-in-notice";
import { DEMO } from "@/lib/fixtures";
import { safeNext } from "@/lib/utils";
import { authUi } from "@/server/auth";

export const metadata: Metadata = { title: "Family sign-in" };

export default async function FamilySignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "/family", "/family");
  const enrolling = next.startsWith("/family/enroll");
  const auth = authUi();
  return (
    <div className="container-marketing pb-8 pt-6 lg:pt-10">
      <div className="mx-auto flex max-w-[680px] flex-col gap-6">
        <SignedInNotice />
        <Link href="/sign-in?role=student" className="inline-flex min-h-11 items-center gap-2 self-start font-medium underline underline-offset-4">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to student sign-in
        </Link>
        <div className="rounded-[20px] border border-border bg-card p-6 sm:p-10">
          <div className="mb-6 flex flex-col gap-2">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">Parents and guardians</p>
            <h1 className="font-display text-[32px] font-semibold leading-tight sm:text-[40px]">
              {enrolling ? "Sign in to enroll" : "Manage family enrollment"}
            </h1>
            <p className="text-muted-foreground">
              {enrolling
                ? "Use your email to start the enrollment. You can save it and come back later."
                : "See enrollment status, payment instructions and the class schedule, or create a classroom code for your child."}
            </p>
          </div>
          <EmailLinkForm
            role="family"
            label="Your email"
            next={next}
            submitLabel="Email me a sign-in link"
            auth={auth}
            demoEmail={DEMO.familyEmail}
            demoHint={
              <>
                The sample family (<strong>{DEMO.familyEmail}</strong>) has one confirmed and one pending learner. Any other
                email starts an empty family so you can enroll from scratch.
              </>
            }
          />
        </div>
      </div>
    </div>
  );
}
