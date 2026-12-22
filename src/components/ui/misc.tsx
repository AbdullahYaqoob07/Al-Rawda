"use client";

import * as React from "react";
import { Accordion as Acc, Tabs as T } from "radix-ui";
import { ChevronDown } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/* ---------------- Accordion ---------------- */
export function Accordion(props: React.ComponentProps<typeof Acc.Root>) {
  return <Acc.Root {...props} />;
}
export function AccordionItem({ className, ...props }: React.ComponentProps<typeof Acc.Item>) {
  return <Acc.Item className={cn("border-b border-border last:border-b-0", className)} {...props} />;
}
export function AccordionTrigger({
  className,
  children,
  headingLevel = 3,
  ...props
}: React.ComponentProps<typeof Acc.Trigger> & { headingLevel?: 2 | 3 | 4 }) {
  const H = `h${headingLevel}` as "h3";
  return (
    <Acc.Header asChild>
      <H className="font-sans">
        <Acc.Trigger
          className={cn(
            "group flex min-h-12 w-full items-center justify-between gap-4 py-3 text-start text-[16px] font-semibold text-foreground hover:underline underline-offset-4",
            className,
          )}
          {...props}
        >
          {children}
          <ChevronDown
            className="size-5 shrink-0 text-muted-foreground transition-transform duration-[var(--dur-3)] group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
        </Acc.Trigger>
      </H>
    </Acc.Header>
  );
}
export function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof Acc.Content>) {
  return (
    <Acc.Content className="anim-accordion overflow-hidden" {...props}>
      <div className={cn("pb-4 text-[15px] leading-6 text-muted-foreground", className)}>{children}</div>
    </Acc.Content>
  );
}

/* ---------------- Tabs ---------------- */
export const Tabs = T.Root;
export function TabsList({ className, ...props }: React.ComponentProps<typeof T.List>) {
  return (
    <T.List
      className={cn("inline-flex max-w-full flex-wrap gap-1 rounded-[12px] border border-border bg-muted p-1", className)}
      {...props}
    />
  );
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn(
        "min-h-10 rounded-[9px] px-4 text-[15px] font-semibold text-muted-foreground transition-colors data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
export function TabsContent({ className, ...props }: React.ComponentProps<typeof T.Content>) {
  return <T.Content className={cn("anim-panel mt-5", className)} {...props} />;
}

/* ---------------- Progress ---------------- */
export function ProgressBar({ value, max = 100, label, className }: { value: number; max?: number; label: string; className?: string }) {
  const pct = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn("h-2.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className="h-full origin-left rounded-full bg-primary transition-[width] duration-[var(--dur-4)] ease-[var(--ease-out)]"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ---------------- Skeleton ---------------- */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("rounded-[12px] bg-[#e7dccb]", className)} />;
}

export function Separator({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-border", className)} />;
}
