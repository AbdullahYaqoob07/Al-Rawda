"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { Clock, Info, Lock, WifiOff } from "@/components/ui/icons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

/** Page heading that receives focus on client navigation (spec 05/17). */
export function PageHeading({
  children,
  eyebrow,
  description,
  actions,
  className,
}: {
  children: React.ReactNode;
  eyebrow?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  const ref = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    const flag = sessionStorage.getItem("alr:focus-heading");
    if (flag) {
      sessionStorage.removeItem("alr:focus-heading");
      ref.current?.focus();
    }
  }, []);
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="flex min-w-0 flex-col gap-1.5">
        {eyebrow ? <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">{eyebrow}</p> : null}
        <h1 ref={ref} tabIndex={-1} className="font-display text-[32px] font-semibold leading-[38px] lg:text-[44px] lg:leading-[52px]">
          {children}
        </h1>
        {description ? <div className="max-w-[680px] text-muted-foreground">{description}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  );
}

export function useDocumentTitle(title: string, values?: Record<string, unknown>) {
  const { t } = useTranslation();
  const documentTitle = `${t(title, values)} · ${t("Al Rawda")}`;
  React.useEffect(() => {
    document.title = documentTitle;
  }, [documentTitle]);
}

export function focusNextHeading() {
  try {
    sessionStorage.setItem("alr:focus-heading", "1");
  } catch {
    /* ignore */
  }
}

export function LoadingState({ label = "Loading…", rows = 3 }: { label?: string; rows?: number }) {
  const { t } = useTranslation();
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground" role="status">
        {t(label)}
      </p>
      <Skeleton className="h-10 w-2/3 max-w-md" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-28 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  icon,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[16px] border border-dashed border-input bg-card/60 p-6">
      {icon}
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {children ? <div className="text-muted-foreground">{children}</div> : null}
      {action}
    </div>
  );
}

/** Explanatory screen for wrong role, pending enrollment or unavailable content. */
export function AccessScreen({
  title,
  children,
  actions,
  tone = "lock",
}: {
  title: string;
  children: React.ReactNode;
  actions: React.ReactNode;
  tone?: "lock" | "pending" | "missing";
}) {
  const Icon = tone === "pending" ? Clock : tone === "missing" ? Info : Lock;
  const ref = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col items-start gap-4 rounded-[20px] border border-border bg-card p-5 sm:p-6">
      <span className="grid size-14 place-items-center rounded-[14px] bg-syrup text-russet">
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <h1 ref={ref} tabIndex={-1} className="font-display text-[30px] font-semibold leading-tight">
        {title}
      </h1>
      <div className="text-muted-foreground [&_strong]:text-foreground">{children}</div>
      <div className="mt-2 flex flex-wrap gap-3">{actions}</div>
    </div>
  );
}

export function LinkButton({
  href,
  children,
  variant = "primary",
  size = "md",
  className,
}: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg" | "child";
  className?: string;
}) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant, size }), className)}>
      {children}
    </Link>
  );
}

const statusMap = {
  confirmed: { label: "Confirmed", cls: "text-primary" },
  pending: { label: "Payment pending", cls: "text-warning-fg" },
  needs_action: { label: "Needs action", cls: "text-destructive" },
  draft: { label: "Draft", cls: "text-muted-foreground" },
  cancelled: { label: "Cancelled", cls: "text-muted-foreground" },
} as const;

/** Enrollment status as a plain, colored label. The wording carries the meaning. */
export function EnrollmentStatusBadge({ status }: { status: keyof typeof statusMap }) {
  const { t } = useTranslation();
  const { label, cls } = statusMap[status];
  return <span className={cn("whitespace-nowrap text-[14px] font-semibold", cls)}>{t(label)}</span>;
}

export function useOnline() {
  return React.useSyncExternalStore(
    (cb) => {
      window.addEventListener("online", cb);
      window.addEventListener("offline", cb);
      return () => {
        window.removeEventListener("online", cb);
        window.removeEventListener("offline", cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

export function OfflineBanner({ children }: { children?: React.ReactNode }) {
  const { t: translate } = useTranslation();
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="flex items-start gap-3 rounded-[14px] border border-[#e2c38f] bg-warning-bg p-4 text-warning-fg">
      <WifiOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p>{children ?? translate("You’re offline. You can keep reading. Saving will work again when you reconnect.")}</p>
    </div>
  );
}
