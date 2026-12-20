import { test, expect, devices, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { noHorizontalOverflow, settleAnimations } from "./helpers";

/**
 * Public-site motion: the timed hero entrance, scroll reveals, scroll-linked hero depth,
 * smoothed wheel scrolling (Lenis) and eased same-page links, plus their fallbacks
 * (reduced motion, touch, no JavaScript, failed JavaScript) and the auth pages they must not touch.
 */

const MARKETING = ["/", "/courses", "/courses/arabic", "/courses/quran", "/how-it-works"];
const HEADLINE = "Live Arabic and Qur’an classes for children";

type MotionWindow = Window & { __samples?: number[]; __marker?: string };

/** Hydrated (the runtime has armed or revealed the page's reveal blocks) and fonts settled, so layout is final. */
async function waitForRuntime(page: Page) {
  await page.waitForFunction(() => document.querySelector("[data-reveal-armed], [data-revealed]") !== null);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** Runtime ready with Lenis wheel smoothing switched on. */
async function waitForSmoothing(page: Page) {
  await waitForRuntime(page);
  await page.waitForFunction(() => document.documentElement.classList.contains("lenis"));
}

/** Records window.scrollY once per frame while `action` runs. */
async function sampleScroll(page: Page, action: () => Promise<unknown>, frames = 120) {
  await page.evaluate((n) => {
    const w = window as MotionWindow;
    w.__samples = [];
    const tick = () => {
      w.__samples!.push(Math.round(window.scrollY));
      if (w.__samples!.length < n) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, frames);
  await action();
  await page.waitForFunction((n) => ((window as MotionWindow).__samples?.length ?? 0) >= n, frames);
  return page.evaluate(() => (window as MotionWindow).__samples!);
}

/** Where a fragment link should land: the target's top minus its scroll-margin, within the scroll range. */
function fragmentTop(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel)!;
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    return Math.round(Math.max(0, Math.min(max, el.getBoundingClientRect().top + scrollY - margin)));
  }, selector);
}

/** Walks the page from top to bottom so every reveal block fires, then waits for the transitions. */
async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    const step = Math.round(innerHeight * 0.6);
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await page.waitForFunction(() => document.querySelectorAll("[data-reveal]:not([data-revealed])").length === 0);
  await settleAnimations(page);
}

const opacityOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("hero headline rises word by word with the photo and CTA in one sequence", async ({ page }) => {
    await page.goto("/");
    const h1 = page.getByRole("heading", { level: 1, name: HEADLINE, exact: true });
    await expect(h1).toHaveText(HEADLINE);
    await expect(h1.locator(".split-word")).toHaveCount(HEADLINE.split(" ").length);

    const timing = await page.evaluate(() => {
      const delays = (sel: string, name: string) =>
        [...document.querySelectorAll(sel)].map((el) => {
          const style = getComputedStyle(el);
          const index = style.animationName.split(", ").indexOf(name);
          if (index === -1) return null;
          const delays = style.animationDelay.split(", ");
          const delay = delays[index % delays.length];
          return parseFloat(delay) * (delay.endsWith("ms") ? 1 : 1000);
        });
      return {
        words: delays("#hero-title .split-word > span", "word-rise"),
        photo: delays(".hero-photo-frame", "hero-aperture")[0],
        zoom: delays(".hero-photo-img", "hero-zoom")[0],
        lede: delays(".hero-copy > p", "focus-in")[0],
        cta: delays(".hero-copy > div", "rise-soft")[0],
      };
    });
    // Every word animates, each a beat after the last.
    expect(timing.words.every((d) => typeof d === "number")).toBe(true);
    const words = timing.words as number[];
    for (let i = 1; i < words.length; i++) expect(words[i]).toBeGreaterThan(words[i - 1]);
    // The photo opens with the first words; the lede and CTA land as the headline finishes.
    expect(timing.photo).not.toBeNull();
    expect(timing.zoom).not.toBeNull();
    expect(timing.photo!).toBeLessThanOrEqual(words[0]);
    expect(timing.lede!).toBeGreaterThan(words[3]);
    expect(timing.cta!).toBeGreaterThan(timing.lede!);

    // Settles into the static layout: nothing left offset or clipped away.
    await settleAnimations(page);
    const settled = await page.evaluate(() =>
      [...document.querySelectorAll("#hero-title .split-word > span, .hero-photo-img, .hero-copy > *")].every(
        (el) => getComputedStyle(el).transform === "none" && getComputedStyle(el).opacity === "1",
      ),
    );
    expect(settled).toBe(true);
    await expect(page.getByRole("img", { name: /takes notes during an online class/ })).toBeVisible();
  });

  test("sections reveal as they scroll into view, cascading and mid-flight, not at load", async ({ page }) => {
    await page.goto("/");
    await waitForRuntime(page);
    const cards = page.locator('#main ol > li[data-reveal="tilt"]');
    await expect(cards).toHaveCount(4);
    // Below the fold: armed and hidden, not played at page load.
    await page.waitForTimeout(1200);
    for (const card of await cards.all()) {
      await expect(card).toHaveAttribute("data-reveal-armed", "");
      await expect(card).not.toHaveAttribute("data-revealed", "");
    }
    expect(await opacityOf(page, '#main ol > li[data-reveal="tilt"]')).toBe(0);
    const heading = page.locator("#week-title .split-word > span").first();
    expect(await heading.evaluate((el) => getComputedStyle(el).transform)).not.toBe("none");

    await page.locator("#week-title").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await expect(cards.first()).toHaveAttribute("data-revealed", "");
    // Caught mid-flight: partly faded in.
    const mid = await page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const out: number[] = [];
          const el = document.querySelectorAll('#main ol > li[data-reveal="tilt"]')[3];
          const tick = () => {
            out.push(Number(getComputedStyle(el).opacity));
            if (out.length < 40) requestAnimationFrame(tick);
            else resolve(out);
          };
          requestAnimationFrame(tick);
        }),
    );
    expect(mid.some((o) => o > 0.05 && o < 0.95)).toBe(true);
    // Cards that enter together cascade in reading order.
    const order = await cards.evaluateAll((els) => els.map((el) => Number((el as HTMLElement).style.getPropertyValue("--reveal-order"))));
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]);

    await settleAnimations(page);
    expect(await opacityOf(page, '#main ol > li[data-reveal="tilt"]:last-child')).toBe(1);
    expect(await heading.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
    expect(await noHorizontalOverflow(page)).toBeLessThanOrEqual(0);
  });

  test("View courses eases to the section with history and focus intact", async ({ page }) => {
    await page.goto("/");
    await waitForSmoothing(page);
    await page.evaluate(() => ((window as MotionWindow).__marker = "same-document"));
    const target = await fragmentTop(page, "#courses");
    expect(target).toBeGreaterThan(300);

    const samples = await sampleScroll(page, () => page.getByRole("link", { name: "View courses" }).click());
    const between = new Set(samples.filter((y) => y > 5 && y < target - 5));
    expect(between.size, `glides through intermediate positions: ${samples.join(",")}`).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThanOrEqual(samples[i - 1] - 1);
    expect(Math.abs(samples.at(-1)! - (await fragmentTop(page, "#courses")))).toBeLessThanOrEqual(2);

    await expect(page).toHaveURL(/\/#courses$/);
    await expect(page.locator("#courses")).toBeFocused();
    await expect(page.getByRole("heading", { name: "Two subjects, one enrollment" })).toBeInViewport();

    // A new history entry, handled in the same document (no reload).
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    expect(await page.evaluate(() => (window as MotionWindow).__marker)).toBe("same-document");
    await page.goForward();
    await expect(page).toHaveURL(/\/#courses$/);
  });

  test("same-page hash links on other pages and in the footer ease too", async ({ page }) => {
    await page.goto("/how-it-works");
    await waitForSmoothing(page);
    const target = await fragmentTop(page, "#grading");
    const samples = await sampleScroll(page, () => page.getByRole("link", { name: "How grades are calculated" }).click());
    expect(new Set(samples.filter((y) => y > 5 && y < target - 5)).size).toBeGreaterThanOrEqual(8);
    expect(Math.abs(samples.at(-1)! - target)).toBeLessThanOrEqual(2);
    await expect(page).toHaveURL(/\/how-it-works#grading$/);
    await expect(page.locator("#grading")).toBeFocused();

    await page.goto("/");
    await waitForSmoothing(page);
    await page.getByRole("contentinfo").getByRole("link", { name: "Questions from parents" }).click();
    await expect(page).toHaveURL(/\/#faq-title$/);
    await expect(page.locator("#faq-title")).toBeFocused();
    await expect(page.locator("#faq-title")).toBeInViewport();
  });

  test("mouse wheel scrolling is smoothed, not stepped", async ({ page }) => {
    await page.goto("/");
    await waitForSmoothing(page);
    await page.mouse.move(720, 450);
    const samples = await sampleScroll(page, () => page.mouse.wheel(0, 500), 90);
    const moving = samples.filter((y) => y > 2 && y < 495);
    expect(new Set(moving).size, `eases between steps: ${samples.join(",")}`).toBeGreaterThanOrEqual(6);
    expect(samples.at(-1)!).toBeGreaterThanOrEqual(495);
    expect(samples.at(-1)!).toBeLessThanOrEqual(505);
  });

  test("scroll-linked depth moves the hero photo while it scrolls away", async ({ page }) => {
    await page.goto("/");
    const supported = await page.evaluate(() => CSS.supports("animation-timeline: scroll()"));
    test.skip(!supported, "scroll-driven animations not supported in this browser");
    const depth = () =>
      page.locator(".hero-depth").evaluate((el) => {
        const m = new DOMMatrixReadOnly(getComputedStyle(el).transform === "none" ? undefined : getComputedStyle(el).transform);
        return { scale: m.a, y: m.f };
      });
    const atTop = await depth();
    expect(atTop.scale).toBeCloseTo(1, 2);
    await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
    await page.waitForTimeout(100);
    const partWay = await depth();
    await page.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
    await page.waitForTimeout(100);
    const further = await depth();
    expect(partWay.scale).toBeGreaterThan(1.02);
    expect(further.scale).toBeGreaterThan(partWay.scale);
    expect(further.y).toBeGreaterThan(partWay.y);
    // The photo always covers its frame: the drift never exceeds the scale's overflow.
    const covered = await page.locator(".hero-depth").evaluate((el) => {
      const frame = el.parentElement!.getBoundingClientRect();
      const img = el.getBoundingClientRect();
      return img.top <= frame.top + 0.5 && img.bottom >= frame.bottom - 0.5;
    });
    expect(covered).toBe(true);
  });

  test("open dialogs pause smooth scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 900 });
    await page.goto("/");
    await waitForSmoothing(page);
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/lenis-stopped/);
    await page.mouse.move(100, 600);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.keyboard.press("Escape");
    await expect(page.locator("html")).not.toHaveClass(/lenis-stopped/);
  });

  test("client navigation arms reveals on the new page; auth pages stay native", async ({ page }) => {
    await page.goto("/");
    await waitForRuntime(page);
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "How it works" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "How Al Rawda works" })).toBeVisible();
    await expect(page.locator("#grading-h")).toHaveAttribute("data-reveal-armed", "");
    await page.locator("#grading").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(page.locator("#grading-h")).toHaveAttribute("data-revealed", "");

    // Sign-in is a public route but not a marketing page: no smoothing, no reveal markup.
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.locator("html")).not.toHaveClass(/lenis/);
    for (const p of ["/sign-in", "/sign-in?role=teacher", "/family/sign-in", "/demo"]) {
      await page.goto(p);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("html"), p).not.toHaveClass(/lenis/);
      expect(await page.locator("[data-reveal]").count(), p).toBe(0);
    }
  });

  test("keyboard focus shows a still-hidden block at once and keeps it shown", async ({ page }) => {
    await page.goto("/");
    await waitForRuntime(page);
    const faq = page.locator('#main [data-reveal="rows"]').last();
    await expect(faq).toHaveAttribute("data-reveal-armed", "");
    await expect(faq).not.toHaveAttribute("data-revealed", "");
    // Keyboard modality (Tab to the skip link), then move focus without scrolling, so only the focus
    // handling can show it: no fade to wait for.
    await page.keyboard.press("Tab");
    const opacities = await faq.evaluate((list) => {
      list.querySelector<HTMLElement>("button")!.focus({ preventScroll: true });
      return [...list.children].map((row) => getComputedStyle(row).opacity);
    });
    expect(opacities.every((o) => o === "1")).toBe(true);
    await expect(faq).toHaveAttribute("data-revealed", "");
    await page.keyboard.press("Tab");
    expect(await faq.evaluate((list) => getComputedStyle(list.firstElementChild!).opacity)).toBe("1");
  });

  test("reveal fires for very tall and tiny blocks alike", async ({ page }) => {
    await page.goto("/");
    await waitForRuntime(page);
    await page.evaluate(() => {
      for (const [id, height] of [["tall-probe", "700vh"], ["tiny-probe", "2px"]]) {
        const el = document.createElement("div");
        el.id = id;
        el.dataset.reveal = "up";
        el.style.height = height;
        document.getElementById("main")!.appendChild(el);
      }
    });
    for (const id of ["tall-probe", "tiny-probe"]) {
      const probe = page.locator(`#${id}`);
      await expect(probe).toHaveAttribute("data-reveal-armed", "");
      await probe.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight / 2, behavior: "instant" }));
      await expect(probe).toHaveAttribute("data-revealed", "");
    }
  });

  test("a runtime that starts late keeps on-screen blocks shown and still reveals the rest", async ({ page }) => {
    // Keep the weekly cards in view and the FAQ below the fold on the compact layout.
    await page.setViewportSize({ width: 1280, height: 520 });
    // Hold the client bundle past the 4s failsafe.
    await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
      await new Promise((r) => setTimeout(r, 5_000));
      await route.continue().catch(() => undefined);
    });
    await page.goto("/", { waitUntil: "commit" });
    await page.locator("#week-title").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    const cards = '#main ol > li[data-reveal="tilt"]';
    await expect.poll(() => opacityOf(page, cards), { timeout: 8_000 }).toBe(1);
    await waitForRuntime(page);
    // Shown by the failsafe, kept shown by the runtime: never hidden again.
    const lowest = await page.evaluate(
      (sel) =>
        new Promise<number>((resolve) => {
          let min = 1;
          let frames = 0;
          const tick = () => {
            for (const el of document.querySelectorAll(sel)) min = Math.min(min, Number(getComputedStyle(el).opacity));
            if (++frames < 30) requestAnimationFrame(tick);
            else resolve(min);
          };
          requestAnimationFrame(tick);
        }),
      cards,
    );
    expect(lowest).toBe(1);
    await expect(page.locator(cards).first()).toHaveAttribute("data-revealed", "");
    // Below the fold: armed again for a normal reveal.
    const faq = page.locator('#main [data-reveal="rows"]').last();
    await expect(faq).toHaveAttribute("data-reveal-armed", "");
    await expect(faq).not.toHaveAttribute("data-revealed", "");
    await faq.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(faq).toHaveAttribute("data-revealed", "");
  });

  test("smoothing follows live changes to reduced motion", async ({ page }) => {
    await page.goto("/");
    await waitForSmoothing(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator("html")).not.toHaveClass(/lenis/);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(page.locator("html")).toHaveClass(/lenis/);
  });

  test("axe: no serious issues once every section has revealed", async ({ page }) => {
    for (const p of MARKETING) {
      await page.goto(p);
      await waitForRuntime(page);
      await scrollThrough(page);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${p}: ${v.id} ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
    }
  });
});

test.describe("touch", () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Pixel 7"];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test("native scrolling, eased hash link, reveals and no overflow on every marketing page", async ({ page }) => {
    await page.goto("/");
    await waitForRuntime(page);
    await expect(page.locator("html")).not.toHaveClass(/lenis/);
    const target = await fragmentTop(page, "#courses");
    const samples = await sampleScroll(page, () => page.getByRole("link", { name: "View courses" }).tap());
    expect(new Set(samples.filter((y) => y > 5 && y < target - 5)).size, samples.join(",")).toBeGreaterThanOrEqual(3);
    expect(Math.abs(samples.at(-1)! - target)).toBeLessThanOrEqual(2);
    await expect(page).toHaveURL(/\/#courses$/);
    await expect(page.locator("#courses")).toBeFocused();

    for (const p of MARKETING) {
      await page.goto(p);
      await waitForRuntime(page);
      // Mid-reveal and settled, nothing pokes past the viewport edge.
      await page.evaluate(() => window.scrollTo({ top: innerHeight * 1.5, behavior: "instant" }));
      await page.waitForTimeout(150);
      expect(await noHorizontalOverflow(page), `${p} mid-reveal`).toBeLessThanOrEqual(0);
      await scrollThrough(page);
      expect(await noHorizontalOverflow(page), `${p} settled`).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

  test("everything renders in place, links jump, no smoothing", async ({ page }) => {
    await page.goto("/");
    await waitForRuntime(page);
    await expect(page.locator("html")).not.toHaveClass(/lenis/);
    const state = await page.evaluate(() => ({
      hidden: [...document.querySelectorAll("[data-reveal], [data-reveal] > *, .split-word > span")].filter(
        (el) => getComputedStyle(el).opacity !== "1" || !["none", "matrix(1, 0, 0, 1, 0, 0)"].includes(getComputedStyle(el).transform),
      ).length,
      clipped: [...document.querySelectorAll(".split-word")].filter((el) => getComputedStyle(el).clipPath !== "none").length,
      running: document.getAnimations().filter((a) => a.playState === "running").length,
    }));
    expect(state).toEqual({ hidden: 0, clipped: 0, running: 0 });

    const target = await fragmentTop(page, "#courses");
    const samples = await sampleScroll(page, () => page.getByRole("link", { name: "View courses" }).click(), 30);
    const firstAtTarget = samples.findIndex((y) => Math.abs(y - target) <= 2);
    const lastAtTop = samples.findLastIndex((y) => y <= 2);
    expect(firstAtTarget, samples.join(",")).toBeGreaterThan(-1);
    expect(firstAtTarget - lastAtTop, "jumps in one step").toBe(1);
    await expect(page).toHaveURL(/\/#courses$/);
    await expect(page.locator("#courses")).toBeFocused();
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });

  test("server-rendered content is fully visible and the hero still animates in", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(HEADLINE);
    // Reveal blocks are never hidden when scripting is off.
    expect(await page.evaluate(() => [...document.querySelectorAll("[data-reveal]")].every((el) => getComputedStyle(el).opacity === "1"))).toBe(true);
    await page.waitForTimeout(2600);
    expect(
      await page.evaluate(() => [...document.querySelectorAll("#hero-title .split-word > span")].every((el) => getComputedStyle(el).transform === "none")),
    ).toBe(true);
    await page.getByRole("link", { name: "View courses" }).click();
    await expect(page).toHaveURL(/\/#courses$/);
  });
});

test("if the client script never loads, hidden sections still appear", async ({ page }) => {
  await page.route(/\/_next\/static\/chunks\/.*\.js/, (route) => route.abort());
  await page.goto("/");
  const below = '#main ol > li[data-reveal="tilt"]';
  expect(await opacityOf(page, below)).toBe(0);
  await expect.poll(() => opacityOf(page, below), { timeout: 8_000 }).toBe(1);
});
