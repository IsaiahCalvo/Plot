// Shared helpers for the round 5 walk. Run from the repo root: node docs/ui/build-v3/round5/probes/<name>.mjs
import { chromium } from "playwright";
export const BASE = process.env.PLOT_BASE ?? "http://127.0.0.1:5551";
export const DIR = "docs/ui/build-v3/round5";
export async function open(width = 1440, height = 900, o = {}) {
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", headless: true });
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  page.on("dialog", (d) => { errors.push("native dialog: " + d.message()); d.accept().catch(() => {}); });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  return { browser, page, errors, ctx };
}
export const wait = (page, ms) => page.waitForTimeout(ms);
export async function shot(page, name, clip) {
  await page.screenshot({ path: `${DIR}/${name}.png`, ...(clip ? { clip } : {}) });
}
export function log(label, value) {
  console.log(`${label}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
}
export async function openJob(page, match) {
  await page.click(`[data-open-path*="${match}"]`);
  await wait(page, 1800);
}
