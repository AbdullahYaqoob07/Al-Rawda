"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, type AppIcon } from "@/components/ui/icons";
import { LanguageSwitch } from "@/components/shared/language-switch";
import { LogoMark } from "@/components/brand/logo";
import { PageTransition } from "@/components/shared/motion";
import { Sheet } from "@/components/ui/overlays";
import { buttonVariants } from "@/components/ui/button";
import { useSignOut } from "@/components/auth/sign-out";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  Icon: AppIcon;
  match?: (path: string) => boolean;
  badge?: number;
}

function isActive(item: NavItem, path: string) {
  if (item.match) return item.match(path);
  return path === item.href || path.startsWith(item.href + "/");
}

function NavLinks({ items, path, onNavigate, size = "md" }: { items: NavItem[]; path: string; onNavigate?: () => void; size?: "md" | "lg" }) {
  const { t: translate } = useTranslation();
  return (
    <ul className="flex flex-col gap-1">
      {items.map((it) => {
        const active = isActive(it, path);
        return (
          <li key={it.href}>
            <Link
              href={it.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn("sidebar-link", size === "lg" ? "text-[17px]" : "min-h-11 text-[15.5px]")}
            >
              <it.Icon weight={active ? "fill" : "duotone"} className="size-[22px] shrink-0" aria-hidden="true" />
              <span className="flex-1">{translate(it.label)}</span>
              {it.badge ? (
                <span className={cn("min-w-6 rounded-full px-1.5 text-center text-[13px] font-semibold leading-6 tabular-nums", active ? "bg-white/15 text-white" : "bg-card text-russet")}>
                  {it.badge}
                  <span className="sr-only">{" "}{translate("waiting")}</span>
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function WorkspaceShell({
  areaName,
  homeHref,
  nav,
  user,
  signOutLabel = "Sign out",
  mobileNav = "sheet",
  children,
}: {
  areaName: string;
  homeHref: string;
  nav: NavItem[];
  user: React.ReactNode;
  signOutLabel?: string;
  mobileNav?: "sheet" | "bottom";
  children: React.ReactNode;
}) {
  const { t: translate } = useTranslation();
  const path = usePathname();
  const signOutWithFeedback = useSignOut();
  const [open, setOpen] = React.useState(false);
  function doSignOut() {
    setOpen(false);
    void signOutWithFeedback("/sign-in");
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-e border-border bg-[#ede4d4] px-4 py-5 lg:flex">
        <Link href={homeHref} className="flex items-center gap-2 rounded-lg px-2" aria-label={translate("Al Rawda {{area}} home", { area: translate(areaName) })}>
          <LogoMark className="h-9 w-10" />
          <span className="flex flex-col leading-tight">
            <span className="font-display text-[22px] font-semibold">{translate("Al Rawda")}</span>
            <span className="text-[13px] text-muted-foreground">{translate(areaName)}</span>
          </span>
        </Link>
        <nav aria-label={translate(areaName)}>
          <NavLinks items={nav} path={path} />
        </nav>
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
          <div className="px-2 text-[14px]">{user}</div>
          <LanguageSwitch className="justify-start" />
          <button type="button" onClick={doSignOut} className={cn(buttonVariants({ variant: "ghost", size: "md" }), "justify-start")}>
            <LogOut aria-hidden="true" /> {translate(signOutLabel)}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6 lg:hidden">
          <Link href={homeHref} className="flex min-w-0 items-center gap-2 rounded-lg" aria-label={translate("Al Rawda {{area}} home", { area: translate(areaName) })}>
            <LogoMark className="h-8 w-9" />
            <span className="flex flex-col leading-tight">
              <span className="whitespace-nowrap font-display text-lg font-semibold">{translate("Al Rawda")}</span>
              <span className="text-[12px] text-muted-foreground">{translate(areaName)}</span>
            </span>
          </Link>
          {mobileNav === "sheet" ? (
            <Sheet
              open={open}
              onOpenChange={setOpen}
              title={translate("{{area}} menu", { area: translate(areaName) })}
              trigger={
                <button type="button" className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-12")} aria-label={translate("Open menu")}>
                  <Menu aria-hidden="true" />
                </button>
              }
            >
              <nav aria-label={translate(areaName)}>
                <NavLinks items={nav} path={path} onNavigate={() => setOpen(false)} size="lg" />
              </nav>
              <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
                <div className="px-2 text-[14px]">{user}</div>
                <LanguageSwitch className="justify-start" />
                <button type="button" onClick={doSignOut} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}>
                  <LogOut aria-hidden="true" /> {translate(signOutLabel)}
                </button>
              </div>
            </Sheet>
          ) : (
            <button type="button" onClick={doSignOut} className={cn(buttonVariants({ variant: "ghost" }), "-me-2 min-h-12 px-2 text-[15px] sm:me-0 sm:px-5")}>
              <LogOut aria-hidden="true" /> {translate(signOutLabel)}
            </button>
          )}
        </header>

        <main
          id="main"
          tabIndex={-1}
          className={cn(
            "mx-auto flex w-full max-w-[1180px] flex-1 flex-col px-4 py-5 sm:px-6 lg:px-8 lg:py-6",
            mobileNav === "bottom" && "pb-[calc(80px+env(safe-area-inset-bottom))] lg:pb-8",
          )}
        >
          <PageTransition className="flex min-w-0 flex-1 flex-col gap-6">{children}</PageTransition>
          {mobileNav === "bottom" ? (
            <div className="mt-6 flex justify-center border-t border-border pt-3 lg:hidden">
              <LanguageSwitch />
            </div>
          ) : null}
        </main>
      </div>

      {mobileNav === "bottom" ? (
        <nav
          aria-label={translate("{{area}} tabs", { area: translate(areaName) })}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/98 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_-12px_rgba(73,35,16,0.3)] lg:hidden"
        >
          <ul className="mx-auto grid max-w-[640px]" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
            {nav.map((it) => {
              const active = isActive(it, path);
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-[64px] flex-col items-center justify-center gap-1 font-semibold transition-colors duration-[var(--dur-2)]",
                      nav.length > 5 ? "text-[11.5px] tracking-[-0.02em] min-[360px]:text-[12px] min-[400px]:text-[12.5px]" : "text-[12.5px]",
                      active ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    <span className={cn("grid h-8 w-12 place-items-center rounded-full transition-[background-color,transform] duration-[var(--dur-3)] ease-[var(--ease-spring)]", active ? "scale-100 bg-accent" : "scale-90")}>
                      <it.Icon weight={active ? "fill" : "duotone"} className="size-[22px]" aria-hidden="true" />
                    </span>
                    {translate(it.label, { context: "tab" })}
                    {it.badge ? (
                      <span className="absolute right-[calc(50%-28px)] top-1 text-[11px] font-bold tabular-nums text-russet">
                        {it.badge}
                        <span className="sr-only">{" "}{translate("waiting")}</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}

/** Focused header for lesson, practice and assignment views (spec 01). */
export function FocusHeader({ back, title, right, wide }: { wide?: boolean; back: { href: string; label: string } | React.ReactNode; title: string; right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className={cn(
        "mx-auto flex h-16 items-center justify-between gap-3 px-4 sm:px-6",
        wide ? "max-w-[1664px] lg:px-8" : "max-w-[1180px] lg:px-10",
      )}>
        {back && typeof back === "object" && "href" in (back as object) ? (
          <Link href={(back as { href: string }).href} className={cn(buttonVariants({ variant: "ghost" }), "min-h-12 -ms-2 px-3 text-[16px]")}>
            <span aria-hidden="true" className="directional-icon">←</span> {(back as { label: string }).label}
          </Link>
        ) : (
          (back as React.ReactNode)
        )}
        <p className="hidden truncate text-[15px] font-medium text-muted-foreground sm:block">{title}</p>
        <div className="flex items-center gap-2">{right}</div>
      </div>
    </header>
  );
}
