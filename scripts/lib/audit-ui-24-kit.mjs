// UI audit 24: the pieces of the slowed-save walk (`scripts/audit-ui-24-draw-first.mjs`).
// Each edit is timed from the press to the moment the desk shows it, and the
// title bar's save dot is read at that moment: "saving" proves the desk drew
// before the file saved.
import { readFileSync } from "node:fs";

export const SAVE_MS = 2500;

// While `timed` waits for an edit to show, every save is held until it has
// looked: an edit the desk draws only after its save never shows, however
// slow or busy the PC is. Between edits a save is slowed to SAVE_MS.
let hold = null;

/** Slow every save to SAVE_MS, as a busy PC or a slow OneDrive would, and hold it during `timed`. */
export async function slowSaves(page) {
  await page.route("**/api/plots/save", async (route) => {
    if (hold) await hold.promise;
    else await new Promise((done) => setTimeout(done, SAVE_MS));
    await route.continue();
  });
}

/** Every save has reached the disk: the title bar says Saved. */
export async function savedToDisk(page, ms = 15000) {
  await page.waitForFunction(() => document.querySelector("[data-save-state]")?.getAttribute("data-save-state") === "saved", null, { timeout: ms, polling: 100 }).catch(() => {});
}

/** How many of `selector` the page shows. */
export function count(page, selector) {
  return page.evaluate((sel) => document.querySelectorAll(sel).length, selector);
}

/**
 * Run `act`, then wait until `selector` counts `want`. Returns how long that
 * took and what the save dot read when it did.
 */
export function timed(page, act, selector, want, ms = 8000, atLeast = false) {
  const shows = ([sel, n, min]) => (min ? document.querySelectorAll(sel).length >= n : document.querySelectorAll(sel).length === n);
  return timedUntil(page, act, shows, [selector, want, atLeast], ms);
}

/** As `timed`, but waits until `shows(arg)` is true in the page (UI audit 25: a View's zoom words). */
export async function timedUntil(page, act, shows, arg, ms = 8000) {
  const gate = {};
  gate.promise = new Promise((done) => { gate.release = done; });
  hold = gate;
  const t0 = Date.now();
  await act();
  const seen = await page
    .waitForFunction(shows, arg, { timeout: ms, polling: 20 })
    .then(() => true)
    .catch(() => false);
  const took = Date.now() - t0;
  const dot = await page.evaluate(() => document.querySelector("[data-save-state]")?.getAttribute("data-save-state") ?? "none");
  hold = null;
  gate.release();
  return { seen, ms: took, dot };
}

/** The job as it reopens, read from the disk. */
export function readPlt(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function sheetsOf(job) {
  return job.sections.flatMap((section) => section.sheets);
}

/** Two clicks on the plan, `dx` across from its middle, for a Rectangle. */
export async function twoCorners(page, dx = 0, dy = 0) {
  const box = await page.locator("[data-viewport]").first().boundingBox();
  const x = box.x + box.width / 2 + dx;
  const y = box.y + box.height / 2 + dy;
  await page.mouse.click(x, y);
  await page.waitForTimeout(120);
  await page.mouse.click(x + 60, y + 40);
  return { x, y };
}
