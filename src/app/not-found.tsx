import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
      <div className="flex max-w-[560px] flex-col items-start gap-4 rounded-[20px] border border-border bg-card p-8">
        <LogoMark />
        <h1 className="font-display text-[32px] font-semibold">We couldn’t find that page</h1>
        <p className="text-muted-foreground">The link may be out of date. These places are always available:</p>
        <ul className="flex flex-wrap gap-3">
          <li>
            <Link href="/" className="inline-flex min-h-11 items-center rounded-[12px] bg-primary px-5 font-semibold text-white">
              Home
            </Link>
          </li>
          <li>
            <Link href="/courses" className="inline-flex min-h-11 items-center rounded-[12px] border border-input px-5 font-semibold">
              Courses
            </Link>
          </li>
          <li>
            <Link href="/sign-in" className="inline-flex min-h-11 items-center rounded-[12px] border border-input px-5 font-semibold">
              Sign in
            </Link>
          </li>
        </ul>
      </div>
    </main>
  );
}
