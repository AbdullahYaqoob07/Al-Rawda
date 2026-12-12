import * as React from "react";
import { cn } from "@/lib/utils";

/** A calm callout: card surface, a thin rule on the leading edge, and the title in the tone's ink. */
const tones = {
  info: { rule: "border-s-border", title: "text-foreground" },
  success: { rule: "border-s-primary", title: "text-primary" },
  warning: { rule: "border-s-[#b7802f]", title: "text-warning-fg" },
  error: { rule: "border-s-destructive", title: "text-destructive" },
};

export function Alert({
  tone = "info",
  title,
  children,
  className,
  action,
  role,
  ...props
}: Omit<React.HTMLAttributes<HTMLDivElement>, "title"> & {
  tone?: keyof typeof tones;
  title?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const t = tones[tone];
  return (
    <div
      role={role ?? (tone === "error" ? "alert" : undefined)}
      className={cn("flex rounded-[12px] border border-border border-s-[3px] bg-card px-4 py-3.5 text-foreground", t.rule, className)}
      {...props}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? <p className={cn("font-semibold", t.title)}>{title}</p> : null}
        {children ? <div className="text-[15px] leading-6 [&_a]:underline">{children}</div> : null}
        {action ? <div className="mt-2 flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
