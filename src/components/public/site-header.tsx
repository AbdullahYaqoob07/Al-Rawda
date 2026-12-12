"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Sheet } from "@/components/ui/overlays";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/courses", label: "Courses" },
  { href: "/how-it-works", label: "How it works" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  return (
    <header className="relative z-20">
      <div className="container-marketing flex h-[72px] items-center justify-between gap-4 lg:h-24">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-9 md:flex">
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
                {l.label}
              </Link>
            );
          })}
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className={cn(buttonVariants({ variant: "outline", size: "md" }), "h-11 rounded-full px-6")}
              aria-current={pathname === "/sign-in" ? "page" : undefined}
            >
              Sign in
            </Link>
            <Link href="/family/sign-in?next=/family/enroll" className={cn(buttonVariants({ variant: "primary", size: "md" }), "hidden h-11 rounded-full px-6 lg:inline-flex")}>
              Enroll
            </Link>
          </div>
        </nav>
        <div className="md:hidden">
          <Sheet
            open={open}
            onOpenChange={setOpen}
            title="Menu"
            trigger={
              <button
                type="button"
                className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-12 rounded-full")}
                aria-label="Open menu"
              >
                <Menu aria-hidden="true" />
              </button>
            }
          >
            <nav aria-label="Main" className="flex flex-col gap-1">
              {[{ href: "/", label: "Home" }, ...links].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={pathname === l.href ? "page" : undefined}
                  className="flex min-h-12 items-center rounded-[12px] px-3 text-[17px] font-medium hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-primary"
                >
                  {l.label}
                </Link>
              ))}
              <Link
                href="/sign-in"
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-3 w-full")}
              >
                Sign in
              </Link>
              <Link
                href="/family/sign-in?next=/family/enroll"
                onClick={() => setOpen(false)}
                className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-2 w-full")}
              >
                Enroll your child
              </Link>
            </nav>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
