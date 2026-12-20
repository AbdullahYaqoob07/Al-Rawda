"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/** Marketing pages get smoothed wheel scrolling and eased in-page links; sign-in and demo pages stay native. */
const MARKETING_PATH = /^\/(?:courses(?:\/.*)?|how-it-works)?$/;

/** Matches the `reveal-failsafe` delay in globals.css. */
const FAILSAFE_MS = 4000;
/**
 * A block reveals once any part of it is above this line (88% down the viewport). Edge-based rather than
 * a visible-area ratio, so it fires the same way for a 2px rule and a panel many screens tall.
 */
const REVEAL_MARGIN = "0px 0px -12% 0px";
const MAX_CASCADE = 6;
/** Blocks already on screen when a page arrives wait this long, so they follow the page's own intro. */
const INTRO_LEAD_MS = 550;

const NATIVELY_FOCUSABLE = "a[href], area[href], button, input, select, textarea, summary, iframe, [contenteditable]";

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Client half of the public-site motion (the rest is CSS in globals.css):
 * - marks `[data-reveal]` blocks as they scroll into view, cascading blocks that enter together;
 * - on marketing pages, smooths mouse-wheel scrolling with Lenis (fine pointers only, never under
 *   reduced motion, following live changes to either; touch, keyboard and nested scrollers stay native);
 * - eases same-page `#hash` links while keeping history entries and moving focus to the target.
 */
export function MotionRuntime() {
  const pathname = usePathname();
  const marketing = MARKETING_PATH.test(pathname);
  useScrollReveal();
  useSmoothScroll(marketing);
  return null;
}

function useScrollReveal() {
  React.useEffect(() => {
    // Hydrating this late, the CSS failsafe may already be showing blocks: keep those visible.
    const lateStart = performance.now() > FAILSAFE_MS - 300;
    const armedAt = new WeakMap<Element, number>();
    const pending = new Set<HTMLElement>();
    const settled = new WeakSet<Element>();

    const show = (el: HTMLElement, order: number, instant = false) => {
      pending.delete(el);
      io.unobserve(el);
      if (instant) {
        el.setAttribute("data-reveal-instant", "");
        // Restore transitions once the final state has been painted.
        requestAnimationFrame(() => requestAnimationFrame(() => el.removeAttribute("data-reveal-instant")));
      } else {
        const lead = Math.max(0, (armedAt.get(el) ?? 0) + INTRO_LEAD_MS - performance.now());
        el.style.setProperty("--reveal-base", `${Math.round(lead)}ms`);
        el.style.setProperty("--reveal-order", String(Math.min(order, MAX_CASCADE)));
      }
      el.setAttribute("data-revealed", "");
    };
    const byPosition = (a: DOMRect, b: DOMRect) => a.top - b.top || a.left - b.left;

    const io = new IntersectionObserver(
      (entries) => {
        const entering: IntersectionObserverEntry[] = [];
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          const first = !settled.has(el);
          settled.add(el);
          if (entry.isIntersecting) entering.push(entry);
          // Already scrolled past (deep link, restored scroll): show it without a replay.
          else if (first && entry.boundingClientRect.bottom <= 0) show(el, 0, true);
        }
        entering.sort((a, b) => byPosition(a.boundingClientRect, b.boundingClientRect));
        entering.forEach((entry, i) => show(entry.target as HTMLElement, i));
      },
      { rootMargin: REVEAL_MARGIN, threshold: 0 },
    );

    // At the very end of the page (or a page too short to scroll), blocks below the trigger line can never
    // cross it: reveal whatever is on screen.
    let endFrame = 0;
    const revealAtEnd = () => {
      endFrame = 0;
      const doc = document.documentElement;
      if (window.scrollY + window.innerHeight < doc.scrollHeight - 2) return;
      const onScreen: [HTMLElement, DOMRect][] = [];
      for (const el of pending) {
        if (!el.isConnected) {
          pending.delete(el);
          io.unobserve(el);
          continue;
        }
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight) onScreen.push([el, rect]);
      }
      onScreen.sort((a, b) => byPosition(a[1], b[1]));
      onScreen.forEach(([el], i) => show(el, i));
    };
    const checkEnd = () => {
      if (!endFrame && pending.size) endFrame = requestAnimationFrame(revealAtEnd);
    };

    let initialScan = true;
    const arm = (el: HTMLElement) => {
      if (el.hasAttribute("data-revealed") || armedAt.has(el)) return;
      // The first scan belongs to the initial page load (time origin); later ones to a client navigation.
      armedAt.set(el, initialScan ? 0 : performance.now());
      // Late hydration: blocks on screen or already passed stay as the failsafe left them. Blocks still
      // below the fold are off screen, so arming (hiding) them shows no flash.
      if (initialScan && lateStart && el.getBoundingClientRect().top < window.innerHeight) {
        show(el, 0, true);
        return;
      }
      el.setAttribute("data-reveal-armed", "");
      pending.add(el);
      io.observe(el);
    };
    const scan = (root: Document | HTMLElement) => {
      if (root instanceof HTMLElement && root.matches("[data-reveal]")) arm(root);
      root.querySelectorAll<HTMLElement>("[data-reveal]").forEach(arm);
    };

    scan(document);
    initialScan = false;
    checkEnd();

    // Client navigations swap page content in place: arm whatever arrives.
    const mo = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) scan(node);
        });
      }
      checkEnd();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    // Keyboard focus must never sit on something invisible. CSS (:focus-visible) shows a focused block at
    // once; this keeps it, and every reveal block around it, shown after focus moves on. Pointer focus is
    // ignored: it lands on mousedown, and snapping the block into place would move a link out from under the
    // pointer before mouseup, losing the click. A pointer user can see what they press; the scroll reveal
    // handles it as usual.
    const onFocusIn = (event: FocusEvent) => {
      const focused = event.target instanceof Element ? event.target : null;
      if (!focused?.matches(":focus-visible")) return;
      let el = focused.closest<HTMLElement>("[data-reveal]");
      while (el) {
        if (!el.hasAttribute("data-revealed")) show(el, 0, true);
        el = el.parentElement?.closest<HTMLElement>("[data-reveal]") ?? null;
      }
    };
    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("scroll", checkEnd, { passive: true });
    window.addEventListener("resize", checkEnd, { passive: true });

    return () => {
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("scroll", checkEnd);
      window.removeEventListener("resize", checkEnd);
      cancelAnimationFrame(endFrame);
      mo.disconnect();
      io.disconnect();
    };
  }, []);
}

function useSmoothScroll(enabled: boolean) {
  React.useEffect(() => {
    if (!enabled) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let lenis: Lenis | null = null;

    // Radix dialogs (the mobile menu) lock body scroll: pause smoothing while one is open.
    const syncScrollLock = () => {
      if (!lenis) return;
      if (document.body.hasAttribute("data-scroll-locked")) lenis.stop();
      else lenis.start();
    };
    const scrollLock = new MutationObserver(syncScrollLock);
    scrollLock.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] });

    // Wheel smoothing only for a fine pointer without reduced motion, switched on or off as either changes.
    const syncSmoothing = () => {
      const wanted = !reduceMotion.matches && finePointer.matches;
      if (wanted && !lenis) {
        lenis = new Lenis({ autoRaf: true, lerp: 0.1, allowNestedScroll: true, stopInertiaOnNavigate: true });
        syncScrollLock();
      } else if (!wanted && lenis) {
        lenis.destroy();
        lenis = null;
      }
    };
    syncSmoothing();
    reduceMotion.addEventListener("change", syncSmoothing);
    finePointer.addEventListener("change", syncSmoothing);

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      // The skip link keeps its native jump.
      if (!(link instanceof HTMLAnchorElement) || link.classList.contains("skip-link")) return;
      if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return;

      const url = new URL(link.href);
      const here = window.location;
      if (url.origin !== here.origin || url.pathname !== here.pathname || url.search !== here.search || url.hash.length < 2) return;
      let target: HTMLElement | null = null;
      try {
        target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      } catch {
        return;
      }
      if (!target) return;

      // Owns the navigation from here (next/link skips prevented clicks).
      event.preventDefault();
      // Like a native fragment link: a new history entry for a new hash, none for the current one.
      if (url.hash !== here.hash) window.history.pushState(null, "", url.hash);

      const top = fragmentTop(target);
      const smooth = lenis;
      if (smooth && !reduceMotion.matches) {
        const distance = Math.abs(top - window.scrollY);
        smooth.scrollTo(top, { duration: Math.min(1.6, 0.8 + distance / 3000), easing: easeInOutCubic });
      } else {
        window.scrollTo({ top, behavior: reduceMotion.matches ? "instant" : "smooth" });
      }

      // Move focus to the target as a fragment navigation would, without a second jump.
      if (!target.hasAttribute("tabindex") && !target.matches(NATIVELY_FOCUSABLE)) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    };
    // Capture phase so this runs before next/link's own handler.
    window.addEventListener("click", onClick, true);

    return () => {
      window.removeEventListener("click", onClick, true);
      reduceMotion.removeEventListener("change", syncSmoothing);
      finePointer.removeEventListener("change", syncSmoothing);
      scrollLock.disconnect();
      lenis?.destroy();
      lenis = null;
    };
  }, [enabled]);
}

/** Document offset of a fragment target, honouring its scroll-margin-top and the page's scroll range. */
function fragmentTop(el: HTMLElement) {
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(max, el.getBoundingClientRect().top + window.scrollY - margin));
}
