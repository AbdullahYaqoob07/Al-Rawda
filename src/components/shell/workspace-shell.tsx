"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, type LucideIcon } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Sheet } from "@/components/ui/overlays";
import { buttonVariants } from "@/components/ui/button";
import { signOut } from "@/lib/actions";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
  match?: (path: string) => boolean;
  badge?: number;
}

function isActive(item: NavItem, path: string) {
  if (item.match) return item.match(path);
  return path === item.href || path.startsWith(item.href + "/");
}

function NavLinks({ items, path, onNavigate, size = "md" }: { items: NavItem[]; path: string; onNavigate?: () => void; size?: "md" | "lg" }) {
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
              className={cn(
                "flex items-center gap-3 rounded-[12px] px-3 font-medium text-foreground transition-colors duration-[var(--dur-1)] hover:bg-muted",
                size === "lg" ? "min-h-12 text-[17px]" : "min-h-11 text-[15.5px]",
                active && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              <it.Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className="flex-1">{it.label}</span>
              {it.badge ? (
                <span
                  className={cn(
                    "min-w-6 rounded-full px-1.5 text-center text-[12px] font-bold leading-6",
                    active ? "bg-white text-primary" : "bg-russet text-white",
                  )}
                >
                  {it.badge}
                  <span className="sr-only"> waiting</span>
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
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const doSignOut = () => {
    signOut();
    router.replace("/sign-in");
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-border bg-[#ede4d4] px-4 py-6 lg:flex">
        <Link href={homeHref} className="flex items-center gap-2 rounded-lg px-2" aria-label={`Al Rawda ${areaName} home`}>
          <LogoMark className="h-9 w-10" />
          <span className="flex flex-col leading-tight">
            <span className="font-display text-[22px] font-semibold">Al Rawda</span>
            <span className="text-[13px] text-muted-foreground">{areaName}</span>
          </span>
        </Link>
        <nav aria-label={areaName}>
          <NavLinks items={nav} path={path} />
        </nav>
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
          <div className="px-2 text-[14px]">{user}</div>
          <button type="button" onClick={doSignOut} className={cn(buttonVariants({ variant: "ghost", size: "md" }), "justify-start")}>
            <LogOut aria-hidden="true" /> {signOutLabel}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6 lg:hidden">
          <Link href={homeHref} className="flex items-center gap-2 rounded-lg" aria-label={`Al Rawda ${areaName} home`}>
            <LogoMark className="h-8 w-9" />
            <span className="flex flex-col leading-tight">
              <span className="font-display text-lg font-semibold">Al Rawda</span>
              <span className="text-[12px] text-muted-foreground">{areaName}</span>
            </span>
          </Link>
          {mobileNav === "sheet" ? (
            <Sheet
              open={open}
              onOpenChange={setOpen}
              title={`${areaName} menu`}
              trigger={
                <button type="button" className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-12")} aria-label="Open menu">
                  <Menu aria-hidden="true" />
                </button>
              }
            >
              <nav aria-label={areaName}>
                <NavLinks items={nav} path={path} onNavigate={() => setOpen(false)} size="lg" />
              </nav>
              <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
                <div className="px-2 text-[14px]">{user}</div>
                <button type="button" onClick={doSignOut} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}>
                  <LogOut aria-hidden="true" /> {signOutLabel}
                </button>
              </div>
            </Sheet>
          ) : (
            <button type="button" onClick={doSignOut} className={cn(buttonVariants({ variant: "ghost" }), "min-h-12 text-[15px]")}>
              <LogOut aria-hidden="true" /> {signOutLabel}
            </button>
          )}
        </header>

        <main
          id="main"
          tabIndex={-1}
          className={cn(
            "mx-auto flex w-full max-w-[1180px] flex-1 flex-col gap-8 px-4 py-6 sm:px-6 lg:px-10 lg:py-10",
            mobileNav === "bottom" && "pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-10",
          )}
        >
          {children}
        </main>
      </div>

      {mobileNav === "bottom" ? (
        <nav
          aria-label={`${areaName} tabs`}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/98 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_-12px_rgba(73,35,16,0.3)] lg:hidden"
        >
          <ul className="mx-auto grid max-w-[640px] grid-cols-4">
            {nav.map((it) => {
              const active = isActive(it, path);
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-[64px] flex-col items-center justify-center gap-1 text-[13px] font-semibold",
                      active ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    <span className={cn("grid h-8 w-14 place-items-center rounded-full", active && "bg-accent")}>
                      <it.Icon className="size-5" aria-hidden="true" />
                    </span>
                    {it.label}
                    {it.badge ? (
                      <span className="absolute right-[calc(50%-26px)] top-1.5 size-2.5 rounded-full bg-russet" aria-label={`${it.badge} new`} />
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
export function FocusHeader({ back, title, right }: { back: { href: string; label: string } | React.ReactNode; title: string; right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
        {back && typeof back === "object" && "href" in (back as object) ? (
          <Link href={(back as { href: string }).href} className={cn(buttonVariants({ variant: "ghost" }), "min-h-12 -ms-2 px-3 text-[16px]")}>
            <span aria-hidden="true">←</span> {(back as { label: string }).label}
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
