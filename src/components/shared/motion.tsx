"use client";

import * as React from "react";
import { ViewTransition } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Cross-fades page content on client navigation (Link, router.push/replace).
 * Keyed by pathname so filter changes on the same page don't animate.
 * Place it inside persistent layouts so headers and sidebars stay still.
 */
export function PageTransition({ children, className }: { children: React.ReactNode; className?: string }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} enter="page-enter" exit="page-exit" default="none">
      {/* A real box (not display: contents) so the browser can snapshot it. */}
      <div className={className}>{children}</div>
    </ViewTransition>
  );
}

/** Content that swaps in place (tabs, filters): a short cross-fade instead of a slide. */
export function SwapTransition({ swapKey, children }: { swapKey: string; children: React.ReactNode }) {
  return (
    <ViewTransition key={swapKey} enter="page-enter" exit="page-exit" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}

export function usePrefersReducedMotion() {
  return React.useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
}

/** Counts up to `value` once on mount. Shows the final value immediately under reduced motion. */
export function AnimatedNumber({ value, duration = 700, format = (n: number) => String(Math.round(n)) }: { value: number; duration?: number; format?: (n: number) => string }) {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = React.useState(reduced ? value : 0);
  React.useEffect(() => {
    if (reduced) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync to the final value when motion is reduced
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduced]);
  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

/** Circular score indicator that fills on mount. `pct` null shows an empty ring. */
export function ScoreRing({
  pct,
  size = 120,
  stroke = 10,
  color = "var(--primary)",
  children,
  className,
}: {
  pct: number | null;
  size?: number;
  stroke?: number;
  color?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [drawn, setDrawn] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const target = pct === null ? 0 : Math.max(0, Math.min(100, pct));
  return (
    <div className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={drawn ? c * (1 - target / 100) : c}
          style={{ transition: "stroke-dashoffset var(--dur-6) var(--ease-out)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
