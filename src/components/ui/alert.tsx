import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  info: { cls: "border-border bg-card text-foreground", Icon: Info },
  success: { cls: "border-[#b9cdb9] bg-accent text-primary", Icon: CheckCircle2 },
  warning: { cls: "border-[#e2c38f] bg-warning-bg text-warning-fg", Icon: AlertTriangle },
  error: { cls: "border-[#d9a9a3] bg-[#f9ebe8] text-destructive", Icon: XCircle },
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
  const { cls, Icon } = tones[tone];
  return (
    <div
      role={role ?? (tone === "error" ? "alert" : undefined)}
      className={cn("flex gap-3 rounded-[14px] border p-4", cls, className)}
      {...props}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-[15px] leading-6 [&_a]:underline">{children}</div> : null}
        {action ? <div className="mt-2 flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
