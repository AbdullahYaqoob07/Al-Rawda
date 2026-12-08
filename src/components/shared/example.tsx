import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Inline marker placed next to an invented operational value (fee, class time,
 * demo date) so the public prototype never reads as real enrollment terms.
 */
export function ExampleTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "ml-1.5 inline-flex items-center whitespace-nowrap rounded-full border border-dashed border-[#a77a5c] bg-[#f7efe1] px-2 py-px align-middle font-sans text-[11.5px] font-bold uppercase leading-5 tracking-[0.08em] text-russet",
        className,
      )}
    >
      Example<span className="sr-only"> value in this demo, not a real offer</span>
    </span>
  );
}

/** Short visible notice for blocks that show several example values at once. */
export function ExampleNotice({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-[12px] border border-dashed border-[#a77a5c] bg-[#f7efe1] px-3.5 py-2.5 text-[14px] leading-6 text-foreground",
        className,
      )}
    >
      <FlaskConical className="mt-1 size-4 shrink-0 text-russet" aria-hidden="true" />
      <span>
        {children ?? (
          <>
            <strong>Example values.</strong> The fee, class times and dates here are illustrative for this demo. They are not
            real enrollment terms and no payment is taken.
          </>
        )}
      </span>
    </p>
  );
}
