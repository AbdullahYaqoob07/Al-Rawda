"use client";

import { useTranslation } from "react-i18next";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/images/al-rawda.svg"
      width={44}
      height={44}
      alt=""
      loading="eager"
      className={cn("size-11 shrink-0 object-contain", className)}
    />
  );
}

export function Logo({ href = "/", className, label = "Al Rawda home" }: { href?: string; className?: string; label?: string }) {
  const { t: translate } = useTranslation();
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 rounded-lg", className)} aria-label={translate(label)}>
      <LogoMark />
      <span className="font-display text-[29px] font-bold leading-none tracking-[-0.035em] text-primary rtl:tracking-normal">
        {translate("Al Rawda")}
      </span>
    </Link>
  );
}
