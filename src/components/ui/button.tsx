import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[color,background-color,border-color,transform] duration-[var(--dur-1)] ease-[var(--ease-out)] disabled:pointer-events-none disabled:opacity-60 aria-disabled:opacity-60 [&_svg]:shrink-0 [&_svg]:size-[1.1em] select-none",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover active:scale-[0.98]",
        secondary: "border border-input bg-card text-foreground hover:border-foreground/50 hover:bg-[#fffdf8]",
        outline: "border-[1.5px] border-foreground/70 bg-transparent text-foreground hover:bg-card",
        ghost: "text-foreground hover:bg-muted",
        destructive: "bg-destructive text-destructive-foreground hover:bg-[#742422]",
        link: "text-primary underline underline-offset-4 decoration-1 hover:decoration-2 px-0 h-auto",
      },
      size: {
        sm: "h-9 rounded-[10px] px-3 text-sm",
        md: "h-11 rounded-[12px] px-5 text-[15px]",
        lg: "h-12 rounded-full px-7 text-base",
        child: "min-h-12 rounded-[14px] px-6 text-[17px]",
        icon: "size-11 rounded-[12px]",
      },
    },
    compoundVariants: [{ variant: "link", className: "px-0 h-auto min-h-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  pending?: boolean;
  pendingLabel?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, pending, pendingLabel, children, disabled, ...props }, ref) => {
    if (asChild) {
      return <Slot.Root ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props}>{children}</Slot.Root>;
    }
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || pending}
        aria-busy={pending || undefined}
        {...props}
      >
        {pending ? (
          <>
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {pendingLabel ?? children}
          </>
        ) : (
          children
        )}
      </button>
    );
  },
);
Button.displayName = "Button";
