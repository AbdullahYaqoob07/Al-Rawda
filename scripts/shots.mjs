// Usage: node scripts/shots.mjs <baseUrl> <outDir> <path> [path...]
// Captures each path at 320/390/768/1440 and reports horizontal overflow.
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [, , base, out, ...paths] = process.argv;
fs.mkdirSync(out, { recursive: true });
const widths = (process.env.WIDTHS ?? "320,390,768,1440").split(",").map(Number);
const browser = await chromium.launch();
let failures = 0;
for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 800 ? 844 : 900 } });
  if (process.env.STATE) await ctx.addInitScript(process.env.STATE);
  const page = await ctx.newPage();
  for (const p of paths) {
    await page.goto(base + p, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const name = `${p.replace(/[^a-z0-9]+/gi, "_") || "home"}_${w}.png`;
    await page.screenshot({ path: `${out}/${name}`, fullPage: process.env.FULL !== "0" });
    console.log(`${w}px ${p} overflow=${overflow}${overflow > 0 ? "  <-- OVERFLOW" : ""}`);
    if (overflow > 0) failures++;
  }
  await ctx.close();
}
await browser.close();
process.exit(failures ? 1 : 0);
