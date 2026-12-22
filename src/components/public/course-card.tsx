import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import { TrackIconTile } from "@/components/brand/track-icons";
import { cn } from "@/lib/utils";

export function CourseCard({
  track,
  title,
  description,
  href,
  headingLevel = 3,
  children,
  className,
}: {
  track: "arabic" | "quran";
  title: string;
  description: string;
  href: string;
  headingLevel?: 2 | 3;
  children?: React.ReactNode;
  className?: string;
}) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <article
      className={cn(
        "card-surface group relative flex flex-col gap-4 p-4 transition-colors duration-[var(--dur-2)] hover:border-primary/50 focus-within:border-primary/50 sm:p-5",
        className,
      )}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 sm:gap-4">
        <TrackIconTile track={track} className="size-14 rounded-lg sm:size-[68px] [&>svg]:size-10 sm:[&>svg]:size-12" />
        <div className="flex min-w-0 flex-col gap-1">
          <H className="font-display text-[26px] font-semibold leading-tight sm:text-[30px]">
            <Link href={href} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
              {title}
            </Link>
          </H>
          <p className="text-[15px] leading-6 text-muted-foreground sm:text-base">{description}</p>
        </div>
        <ArrowRight className="directional-icon mt-1 size-5 text-primary" aria-hidden="true" />
      </div>
      {children}
      <span className="pointer-events-none absolute inset-0 rounded-xl ring-ring ring-offset-2 ring-offset-background group-has-[a:focus-visible]:ring-[3px]" />
    </article>
  );
}
