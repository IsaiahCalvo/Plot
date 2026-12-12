// Shared pieces of the match lines walk (`scripts/match-lines-walk.mjs`): the
// job, reading it back off disk, and where a paper point is on screen.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const JOB = "Match Lines";

/** Write the job afresh into the server's jobs root and return the .plt path. */
export async function resetMatchJob(baseUrl) {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  const script = path.join(import.meta.dirname, "..", "match-lines-job.ts");
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", script, jobsRoot], { stdio: "ignore" });
  return path.join(jobsRoot, JOB, `${JOB}.plt`);
}

export function readJob(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function sheetOf(job, id) {
  return job.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === id);
}

export function matchLines(job, id = "B1") {
  return (sheetOf(job, id)?.shapes ?? []).filter((shape) => shape.geom.kind === "matchline");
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

/** Client px for a point in Viewport inches, through every camera between (the shape layer's own CTM). */
export async function toScreen(page, xIn, yIn) {
  return page.evaluate(([x, y]) => {
    const svg = document.querySelector("[data-shape-layer]");
    const m = svg.getScreenCTM();
    const px = x * 96;
    const py = y * 96;
    return { x: px * m.a + py * m.c + m.e, y: px * m.b + py * m.d + m.f };
  }, [xIn, yIn]);
}

/** Open a Sheet by its tab or Sheets list row. */
export async function openSheet(page, id) {
  await page.evaluate((sheetId) => document.querySelector(`[data-open-sheet="${sheetId}"]`)?.click(), id);
  await page.waitForFunction((sheetId) => document.querySelector("[data-desk]")?.getAttribute("data-sheet-id") === sheetId, id);
  await page.waitForTimeout(300);
}

/** Arm a tool the way he does: the Annotate group's caret, then its menu row. */
export async function armFromAnnotate(page, tool) {
  await page.click('[data-flyout="g-annotate"]');
  await page.click(`.dock-menu [data-desk-tool="${tool}"]`);
  await page.waitForTimeout(150);
}

/** The words on every match line label on the desk. */
export function labelTexts(page) {
  return page.evaluate(() => [...document.querySelectorAll(".match-line-text")].map((node) => node.textContent));
}

/** The status line. */
export function statusText(page) {
  return page.evaluate(() => document.querySelector("[data-status], .status-msg, .status-strip")?.textContent?.replace(/\s+/g, " ").trim() ?? "");
}

/** Pick a Shape on the desk by clicking its stroke at a paper point. */
export async function clickPaper(page, xIn, yIn, options = {}) {
  const p = await toScreen(page, xIn, yIn);
  await page.mouse.click(p.x, p.y, options);
  await page.waitForTimeout(250);
}
