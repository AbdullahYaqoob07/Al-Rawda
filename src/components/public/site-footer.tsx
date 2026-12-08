import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-[#ece3d3]">
      <div className="container-marketing grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <LogoMark className="h-8 w-9" />
            <span className="font-display text-xl font-semibold">Al Rawda</span>
          </div>
          <p className="max-w-xs text-[15px] text-muted-foreground">
            A small online classroom for Arabic and Qur’an, built for families with children aged 8 to 12.
          </p>
        </div>
        <nav aria-label="Courses" className="flex flex-col gap-2 text-[15px]">
          <h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-muted-foreground">Courses</h2>
          <Link className="hover:underline" href="/courses/arabic">Arabic</Link>
          <Link className="hover:underline" href="/courses/quran">Qur’an</Link>
          <Link className="hover:underline" href="/courses">All courses</Link>
        </nav>
        <nav aria-label="Families" className="flex flex-col gap-2 text-[15px]">
          <h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-muted-foreground">Families</h2>
          <Link className="hover:underline" href="/how-it-works">How it works</Link>
          <Link className="hover:underline" href="/family/sign-in?next=/family/enroll">Enroll in the pilot</Link>
          <Link className="hover:underline" href="/family/sign-in">Manage family enrollment</Link>
        </nav>
        <nav aria-label="Sign in" className="flex flex-col gap-2 text-[15px]">
          <h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-muted-foreground">Sign in</h2>
          <Link className="hover:underline" href="/sign-in?role=student">Student</Link>
          <Link className="hover:underline" href="/sign-in?role=teacher">Teacher</Link>
          <Link className="hover:underline" href="/demo">Demo access &amp; reset</Link>
        </nav>
      </div>
      <div className="container-marketing border-t border-border py-5 text-sm text-muted-foreground">
        Frontend prototype. Enrollment, payment, classroom codes and lessons are sample data stored in this browser.
      </div>
    </footer>
  );
}
