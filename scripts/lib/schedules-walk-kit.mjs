// Shared pieces of the schedules walk (`scripts/schedules-walk.mjs`): the job,
// opening a schedule card, reading its grid, and typing into one cell.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

/** Write the schedules job afresh into the server's jobs root; returns the .plt path. */
export async function resetSchedulesJob(baseUrl) {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  const script = path.join(import.meta.dirname, "..", "schedules-job.ts");
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", script, jobsRoot], { stdio: "ignore" });
  return path.join(jobsRoot, "Schedules", "Schedules.plt");
}

export function readJob(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** Wait until the job on disk says what we want, or give up and return what it says. */
export async function waitForJob(file, done, ms = 5000) {
  const until = Date.now() + ms;
  let job = readJob(file);
  while (!done(job) && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    job = readJob(file);
  }
  return job;
}

/** Open one schedule card from the Schedules pane (the Layers drawer on a phone). */
export async function openSchedule(page, kind) {
  if (await page.locator("[data-close-schedule]").isVisible().catch(() => false)) {
    await page.click("[data-close-schedule]");
    await page.waitForTimeout(250);
  }
  const panel = page.locator('[data-left-panel="schedules"]');
  if (await panel.isVisible().catch(() => false)) {
    if (!(await page.locator(`[data-open-schedule="${kind}"]`).isVisible().catch(() => false))) await panel.click();
  } else {
    await page.click('[data-phone-stop="layers"]');
    await page.click('[data-phone-pane="schedules"]');
  }
  await page.waitForSelector(`[data-open-schedule="${kind}"]`, { state: "visible", timeout: 5000 });
  await page.click(`[data-open-schedule="${kind}"]`);
  await page.waitForSelector("[data-schedule-grid] .jss_worksheet tbody td[data-x]", { timeout: 8000 });
  await page.waitForTimeout(300);
}

/** The grid as rows of { header: text }. */
export function gridRows(page) {
  return page.evaluate(() => {
    const heads = [...document.querySelectorAll("[data-schedule-grid] thead td")].map((td) => td.textContent?.trim() ?? "");
    return [...document.querySelectorAll("[data-schedule-grid] tbody tr")].map((tr) => {
      const cells = [...tr.children].map((td) => td.textContent?.trim() ?? "");
      return Object.fromEntries(heads.map((head, i) => [head, cells[i] ?? ""]));
    });
  });
}

/** The cell under a header, on the first row whose `matchHeader` cell is `matchValue`. */
async function cellAt(page, header, matchHeader, matchValue) {
  return page.evaluateHandle(
    ([want, byHead, byValue]) => {
      const grid = document.querySelector("[data-schedule-grid]");
      const heads = [...grid.querySelectorAll("thead td")];
      const x = heads.find((td) => td.textContent.trim() === want)?.dataset.x;
      const mx = heads.find((td) => td.textContent.trim() === byHead)?.dataset.x;
      const row = [...grid.querySelectorAll("tbody tr")].find((tr) => tr.querySelector(`td[data-x="${mx}"]`)?.textContent.trim() === byValue);
      return row?.querySelector(`td[data-x="${x}"]`) ?? null;
    },
    [header, matchHeader, matchValue],
  );
}

/** Click a cell and type over it, the way he would: type, then Enter. */
export async function typeInto(page, header, matchHeader, matchValue, text) {
  const cell = (await cellAt(page, header, matchHeader, matchValue)).asElement();
  if (!cell) return false;
  await cell.click();
  await page.waitForTimeout(120);
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  return true;
}

/** Whether the page scrolls sideways (a phone must not). */
export function sideScroll(page) {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
}
