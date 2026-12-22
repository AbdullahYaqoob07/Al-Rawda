"use client";

import { useTranslation } from "react-i18next";
import { FlaskConical } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/** Visibly separates demo-only helpers (sample sign-ins, shortcuts) from product UI. */
export function DemoNote({ children, className, title = "Demo" }: { children: React.ReactNode; className?: string; title?: string }) {
  const { t: translate } = useTranslation();
  return (
    <aside
      aria-label={translate("Demo help")}
      className={cn("rounded-[14px] border border-dashed border-[#bfa98e] bg-[#f7efe1] p-4 text-[14.5px] leading-6 text-foreground", className)}
    >
      <p className="mb-1 inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.12em] text-russet">
        <FlaskConical className="size-3.5" aria-hidden="true" /> {translate(title)}
      </p>
      <div>{children}</div>
    </aside>
  );
}
