import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[13px] font-semibold leading-5 whitespace-nowrap [&_svg]:size-3.5",
  {
    variants: {
      tone: {
        neutral: "border-border bg-muted text-foreground",
        positive: "border-[#b9cdb9] bg-accent text-primary",
        warning: "border-[#e2c38f] bg-warning-bg text-warning-fg",
        danger: "border-[#d9a9a3] bg-[#f6e3df] text-destructive",
        russet: "border-syrup-strong bg-syrup text-russet",
        outline: "border-input bg-transparent text-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
