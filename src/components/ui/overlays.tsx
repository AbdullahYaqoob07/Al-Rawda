"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { AlertDialog as AD, Dialog as D } from "radix-ui";
import { X } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button";

/* ---------------- Dialog ---------------- */
export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  ...props
}: React.ComponentProps<typeof D.Content> & { title: React.ReactNode; description?: React.ReactNode }) {
  const { t: translate } = useTranslation();
  return (
    <D.Portal>
      <D.Overlay className="anim-overlay fixed inset-0 z-50" />
      <D.Content
        className={cn(
          "anim-dialog fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-[calc(100vw-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-[18px] border border-border bg-card p-6 shadow-[0_18px_50px_-20px_rgba(73,35,16,0.45)]",
          className,
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <D.Title className="font-display text-xl font-semibold">{title}</D.Title>
            {description ? <D.Description className="text-muted-foreground">{description}</D.Description> : null}
          </div>
          <D.Close className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "-me-2 -mt-2")} aria-label={translate("Close")}>
            <X aria-hidden="true" />
          </D.Close>
        </div>
        {children}
      </D.Content>
    </D.Portal>
  );
}

/* ---------------- Alert Dialog (safer action focused by default) ---------------- */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  destructive,
  pending,
  pendingLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  destructive?: boolean;
  pending?: boolean;
  pendingLabel?: string;
}) {
  const { t: translate } = useTranslation();
  const cancelRef = React.useRef<HTMLButtonElement>(null);
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className="anim-overlay fixed inset-0 z-50" />
        <AD.Content
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelRef.current?.focus();
          }}
          className="anim-dialog fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-[calc(100vw-32px)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-[18px] border border-border bg-card p-6 shadow-[0_18px_50px_-20px_rgba(73,35,16,0.45)]"
        >
          <AD.Title className="font-display text-xl font-semibold">{title}</AD.Title>
          {description ? <AD.Description className="text-muted-foreground">{description}</AD.Description> : null}
          {children}
          <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <AD.Cancel ref={cancelRef} className={buttonVariants({ variant: "secondary" })}>
              {translate(cancelLabel)}
            </AD.Cancel>
            <button
              type="button"
              disabled={pending}
              aria-busy={pending || undefined}
              onClick={onConfirm}
              className={buttonVariants({ variant: destructive ? "destructive" : "primary" })}
            >
              {pending ? pendingLabel ?? translate("Working…") : confirmLabel}
            </button>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  );
}

/* ---------------- Sheet (side drawer on top of Dialog) ---------------- */
export function Sheet({
  open,
  onOpenChange,
  side,
  title,
  children,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: "left" | "right";
  title: string;
  children: React.ReactNode;
  trigger: React.ReactNode;
}) {
  const { i18n, t: translate } = useTranslation();
  const placement = side ?? (i18n.dir() === "rtl" ? "left" : "right");
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal>
        <D.Overlay className="anim-overlay fixed inset-0 z-50" />
        <D.Content
          className={cn(
            "fixed inset-y-0 z-50 flex w-[min(340px,88vw)] flex-col gap-4 overflow-y-auto border-border bg-card p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-xl",
            placement === "right" ? "anim-sheet-right right-0 border-l" : "anim-sheet-left left-0 border-r",
          )}
          aria-describedby={undefined}
        >
          <div className="flex items-center justify-between">
            <D.Title className="font-display text-lg font-semibold">{title}</D.Title>
            <D.Close className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label={translate("Close menu")}>
              <X aria-hidden="true" />
            </D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
