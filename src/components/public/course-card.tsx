import Link from "next/link";
import { ArrowRight } from "lucide-react";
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
  const H = `h${headingLevel}` as "h3";
  return (
    <article
      className={cn(
        "group relative flex items-center gap-5 rounded-[18px] border-[1.5px] border-[#cdb9a1] bg-card/60 p-5 transition-[border-color,transform,background-color] duration-[var(--dur-2)] ease-[var(--ease-out)] hover:border-foreground/60 hover:bg-card focus-within:border-foreground/60 sm:gap-6 sm:p-6 lg:p-7 [@media(hover:hover)]:hover:-translate-y-0.5",
        className,
      )}
    >
      <TrackIconTile track={track} className="max-sm:size-[72px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <H className="font-display text-[26px] font-semibold leading-tight sm:text-[30px]">
          {/* One full-card link target (spec 04) */}
          <Link href={href} className="after:absolute after:inset-0 after:rounded-[18px] focus-visible:outline-none">
            {title}
          </Link>
        </H>
        <p className="text-[15px] leading-6 text-muted-foreground sm:text-base">{description}</p>
        {children}
      </div>
      <ArrowRight
        className="size-7 shrink-0 text-primary transition-transform duration-[var(--dur-2)] group-hover:translate-x-1"
        aria-hidden="true"
      />
      <span className="pointer-events-none absolute inset-0 rounded-[18px] ring-ring ring-offset-2 ring-offset-background group-has-[a:focus-visible]:ring-[3px]" />
    </article>
  );
}
