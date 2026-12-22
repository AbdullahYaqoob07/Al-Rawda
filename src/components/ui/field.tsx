"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { AlertCircle } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/** shadcn/ui Field anatomy: Field, FieldLabel, control, FieldDescription, FieldError. */
export function Field({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-2", className)} {...props} />;
}

export function FieldLabel({
  className,
  required,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  const { t } = useTranslation();
  return (
    <label className={cn("text-[15px] font-semibold text-foreground", className)} {...props}>
      {children}
      {required ? <span className="ms-1 font-normal text-muted-foreground">{t("(required)")}</span> : null}
    </label>
  );
}

export function FieldDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export function FieldError({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  const { t } = useTranslation();
  if (!children) return null;
  return (
    <p className={cn("flex items-start gap-1.5 text-sm font-medium text-destructive", className)} {...props}>
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{typeof children === "string" ? t(children) : children}</span>
    </p>
  );
}

export function FieldSet({
  className,
  legend,
  children,
  ...props
}: React.FieldsetHTMLAttributes<HTMLFieldSetElement> & { legend: React.ReactNode }) {
  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-4", className)} {...props}>
      <legend className="mb-1 font-display text-lg font-semibold">{legend}</legend>
      {children}
    </fieldset>
  );
}

/** Helper: wire ids for label/description/error once. */
export function useFieldIds(name: string) {
  const base = React.useId();
  return {
    id: `${base}-${name}`,
    descId: `${base}-${name}-desc`,
    errId: `${base}-${name}-err`,
  };
}
