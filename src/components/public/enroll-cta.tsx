import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PILOT } from "@/content/pilot";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shared enrollment entry used by every course page (spec 04). */
export function EnrollCta({ className, size = "lg" }: { className?: string; size?: "md" | "lg" }) {
  if (PILOT.enrollmentState !== "open") {
    return (
      <span className={cn(buttonVariants({ variant: "secondary", size }), "pointer-events-none", className)} aria-disabled="true">
        {PILOT.enrollmentState === "full" ? "Cohort full" : "Enrollment closed"}
      </span>
    );
  }
  return (
    <Link href="/family/sign-in?next=/family/enroll" className={cn(buttonVariants({ variant: "primary", size }), className)}>
      Enroll in the pilot
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}
