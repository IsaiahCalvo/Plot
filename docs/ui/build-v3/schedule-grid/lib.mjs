import { chromium } from "playwright";
import { execSync } from "node:child_process";

// Probe helpers for the Schedule grid walk. The server runs on a temp copy of
// the Woodland Park job (PLOT_JOBS_ROOT), never the real jobs folder.
export const BASE = "http://127.0.0.1:5512";
export const DIR = "docs/ui/build-v3/schedule-grid";
const S = "/tmp/claude-0/-home-user-Plot/d133591a-8e93-5b8b-a5b6-482118a9600f/scratchpad";

export function freshJob() {
  execSync(`cp "${S}/jobs/Woodland Park Library/Woodland Park Public Library.plt" "${S}/jobs-grid/Woodland Park Library/"`);
}

export async function openJob({ w = 1440, h = 900, touch = false } = {}) {
  freshJob();
  const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-open-path]");
  if (touch) await page.tap("[data-open-path]"); else await page.click("[data-open-path]");
  await page.waitForSelector("[data-viewport]", { timeout: 15000 });
  await page.waitForTimeout(1000);
  return { browser, ctx, page, errors };
}

export const shot = (page, name) => page.screenshot({ path: `${DIR}/${name}.png` });
export const log = (label, value) => console.log(`${label}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
export const wait = (page, ms = 200) => page.waitForTimeout(ms);

export async function openSchedule(page, kind) {
  const list = await page.$(`[data-open-schedule="${kind}"]`);
  if (!list || !(await list.isVisible())) {
    await page.click('[data-toggle-chrome="schedules"], [aria-label="Schedules"]');
    await wait(page, 300);
  }
  await page.click(`[data-open-schedule="${kind}"]`);
  await page.waitForSelector(`[data-schedule-grid="${kind}"]`);
  await wait(page, 300);
}

/** Row values of the grid as drawn, plus the selected cell and focus. */
export const grid = (page) => page.evaluate(() => {
  const rows = [...document.querySelectorAll("[data-schedule-grid] tbody tr")].map((tr) => [...tr.querySelectorAll("td")].slice(1).map((td) => td.textContent));
  const sel = document.querySelector("[data-schedule-grid] td.highlight-selected, [data-schedule-grid] td.highlight");
  const a = document.activeElement;
  return { rows, sel: sel ? `${sel.dataset.x},${sel.dataset.y}` : null, focus: a ? `${a.tagName}.${a.className}` : null };
});

export const cell = (page, x, y) => page.locator(`[data-schedule-grid] td[data-x="${x}"][data-y="${y}"]`);
export const plotState = (page) => page.evaluate(() => ({
  undo: document.querySelector("[data-history=undo]")?.getAttribute("aria-label"),
  toast: document.querySelector(".toast")?.textContent,
  card: Boolean(document.querySelector("[data-schedule]")),
}));
