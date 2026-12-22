import { getTranslations } from "@/lib/i18n/server";
import { EnrollLink } from "@/components/public/enroll-link";
import { ArrowRight } from "@/components/ui/icons";
import { PILOT } from "@/content/pilot";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shared enrollment entry used by every course page (spec 04). */
export async function EnrollCta({ className, size = "lg", label = "Enroll your child" }: { className?: string; size?: "md" | "lg"; label?: string }) {
  const translate = await getTranslations();
  if (PILOT.enrollmentState !== "open") {
    return (
      <span className={cn(buttonVariants({ variant: "secondary", size }), "pointer-events-none", className)} aria-disabled="true">
        {PILOT.enrollmentState === "full" ? translate("Cohort full") : translate("Enrollment closed")}
      </span>
    );
  }
  return (
    <EnrollLink className={cn(buttonVariants({ variant: "primary", size }), "group", className)}>
      {translate(label)}
      <ArrowRight className="directional-icon transition-transform duration-[var(--dur-2)] group-hover:translate-x-0.5" aria-hidden="true" />
    </EnrollLink>
  );
}
