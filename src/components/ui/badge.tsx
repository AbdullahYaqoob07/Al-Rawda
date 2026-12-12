import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * A quiet status label: words carry the meaning, color only reinforces it.
 * No pills, dots, ticks or tinted backgrounds.
 */
const badgeVariants = cva("inline-flex items-baseline gap-1 whitespace-nowrap text-[13.5px] font-medium leading-5 [&_svg]:hidden", {
  variants: {
    tone: {
      neutral: "text-muted-foreground",
      positive: "text-primary",
      warning: "text-warning-fg",
      danger: "text-destructive",
      russet: "text-russet",
      outline: "text-muted-foreground",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
