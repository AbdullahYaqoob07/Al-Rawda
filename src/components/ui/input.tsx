import * as React from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-[11px] border border-input bg-card px-3.5 text-base text-foreground placeholder:text-[#8a7766] transition-colors duration-[var(--dur-1)] focus-visible:outline-[3px] focus-visible:outline-ring focus-visible:outline-offset-2 aria-[invalid=true]:border-destructive disabled:bg-muted disabled:text-muted-foreground";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(fieldBase, "h-12", className)} {...props} />,
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(fieldBase, "min-h-28 py-3 leading-6", className)} {...props} />
  ),
);
Textarea.displayName = "Textarea";

/** shadcn "Native Select" pattern: native semantics, styled to match. */
export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <div className="relative">
      <select
        ref={ref}
        className={cn(fieldBase, "h-12 appearance-none pe-10 cursor-pointer", className)}
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      >
        <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  ),
);
NativeSelect.displayName = "NativeSelect";

export function Checkbox({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="checkbox"
      className={cn("mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-[#002f1c]", className)}
      {...props}
    />
  );
}
