"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "@/components/ui/icons";
import { SignedOutLanguage } from "@/components/shared/language-switch";
import { Logo } from "@/components/brand/logo";
import { Sheet } from "@/components/ui/overlays";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/courses", label: "Courses" },
  { href: "/how-it-works", label: "How it works" },
];

export function SiteHeader() {
  const { t: translate } = useTranslation();
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  return (
    <header className="relative z-20">
      <div className="container-marketing flex h-[72px] items-center justify-between gap-4 lg:h-20">
        <Logo />
        <nav aria-label={translate("Main")} className="hidden items-center gap-6 md:flex">
          {links.map((l) => {
            const active = pathname === l.href || pathname.startsWith(l.href + "/");
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md py-2 text-[16px] font-medium text-foreground underline-offset-[6px] transition-[text-decoration-color] duration-[var(--dur-2)] hover:underline",
                  active && "underline decoration-2",
                )}
              >
                {translate(l.label)}
              </Link>
            );
          })}
          <div className="flex items-center gap-2">
            <SignedOutLanguage />
            <Link
              href="/sign-in"
              className={cn(buttonVariants({ variant: "outline", size: "md" }), "h-11 rounded-full px-6")}
              aria-current={pathname === "/sign-in" ? "page" : undefined}
            >
              {translate("Sign in")}
            </Link>
            <Link href="/family/sign-in?next=/family/enroll" className={cn(buttonVariants({ variant: "primary", size: "md" }), "hidden h-11 rounded-full px-6 lg:inline-flex")}>
              {translate("Enroll")}
            </Link>
          </div>
        </nav>
        <div className="flex items-center gap-1 md:hidden">
          <SignedOutLanguage />
          <Sheet
            open={open}
            onOpenChange={setOpen}
            title={translate("Menu")}
            trigger={
              <button
                type="button"
                className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-12 rounded-full")}
                aria-label={translate("Open menu")}
              >
                <Menu aria-hidden="true" />
              </button>
            }
          >
            <nav aria-label={translate("Main")} className="flex flex-col gap-1">
              {[{ href: "/", label: "Home" }, ...links].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={pathname === l.href ? "page" : undefined}
                  className="flex min-h-12 items-center rounded-[12px] px-3 text-[17px] font-medium hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-primary"
                >
                  {translate(l.label)}
                </Link>
              ))}
              <Link
                href="/sign-in"
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-3 w-full")}
              >
                {translate("Sign in")}
              </Link>
              <Link
                href="/family/sign-in?next=/family/enroll"
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-2 w-full")}
              >
                {translate("Enroll your child")}
              </Link>
            </nav>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
