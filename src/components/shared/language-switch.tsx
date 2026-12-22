"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Globe } from "@/components/ui/icons";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { localeCookie } from "@/lib/i18n/config";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export function SignedInLanguage() {
  const session = useSession();
  return session ? <LanguageSwitch className="text-inherit hover:bg-white/10" /> : null;
}

export function SignedOutLanguage() {
  const session = useSession();
  return session ? null : <LanguageSwitch />;
}

export function LanguageSwitch({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const locale = i18n.language === "ar" ? "en" : "ar";

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn("min-h-11 shrink-0 whitespace-nowrap", className)}
      disabled={pending}
      aria-busy={pending || undefined}
      aria-label={t("Change language to {{language}}", { language: locale === "ar" ? "العربية" : "English" })}
      onClick={() => {
        document.cookie = `${localeCookie}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
        startTransition(() => router.refresh());
      }}
    >
      <Globe className="size-4" aria-hidden="true" />
      <span lang={locale} dir="auto">{locale === "ar" ? "العربية" : "English"}</span>
    </Button>
  );
}
