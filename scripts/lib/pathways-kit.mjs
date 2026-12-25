// Shared pieces of the pathways walk (`scripts/pathways-walk.mjs`): the job,
// where a Device sits on screen, clicks in Viewport inches, and the saved .plt
// read back the way the job reopens.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const JOB = "Round Seven";

/** Write the demo office afresh into the server's jobs root; returns the .plt path. */
export async function resetPathwaysJob(baseUrl) {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  const script = path.join(import.meta.dirname, "..", "round7-job.ts");
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", script, jobsRoot], { stdio: "ignore" });
  return path.join(jobsRoot, JOB, `${JOB}.plt`);
}

export function readJob(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function sheetOf(job, id = "B1") {
  return job.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === id);
}

export function pathwaysOf(job, id = "B1") {
  return sheetOf(job, id)?.pathways ?? [];
}

export function deviceId(job, name) {
  return job.devices.find((device) => device.name === name)?.id;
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

/** Client px for a point in Viewport inches, through the plan camera, read off the live layer. */
export async function viewportMapper(page) {
  const vp = await page.evaluate(() => {
    // The pathway or shape layer spans the Viewport's paper, under the plan camera.
    const host = document.querySelector("[data-viewport]");
    const layer = document.querySelector("[data-viewport-world] .shape-layer") ?? host;
    const r = layer.getBoundingClientRect();
    return { l: r.left, t: r.top, k: r.width / (host.offsetWidth / 96) };
  });
  return { ...vp, at: (xIn, yIn) => ({ x: vp.l + xIn * vp.k, y: vp.t + yIn * vp.k }) };
}

export async function clickAt(page, vp, xIn, yIn, options = {}) {
  const p = vp.at(xIn, yIn);
  await page.mouse.click(p.x, p.y, options);
  await page.waitForTimeout(140);
}

export async function dblAt(page, vp, xIn, yIn) {
  const p = vp.at(xIn, yIn);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(60);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(300);
}

/** The Camera Schedule's grid as rows of cells by header, read off the open schedule. */
export async function scheduleRows(page, kind = "camera") {
  const panel = page.locator('[data-left-panel="schedules"]');
  if (await panel.isVisible().catch(() => false)) {
    await panel.click();
  } else {
    // The phone: the Layers drawer holds the Schedules pane.
    await page.click('[data-phone-stop="layers"]');
    await page.click('[data-phone-pane="schedules"]');
  }
  await page.waitForSelector(`[data-open-schedule="${kind}"]`, { state: "visible", timeout: 5000 });
  await page.click(`[data-open-schedule="${kind}"]`);
  await page.waitForSelector("[data-schedule-grid] .jss_worksheet", { timeout: 8000 });
  await page.waitForTimeout(300);
  return page.evaluate(() => {
    const heads = [...document.querySelectorAll("[data-schedule-grid] thead td")].map((td) => td.textContent?.trim() ?? "");
    return [...document.querySelectorAll("[data-schedule-grid] tbody tr")].map((tr) => {
      const cells = [...tr.children].map((td) => td.textContent?.trim() ?? "");
      return Object.fromEntries(heads.map((head, i) => [head, cells[i] ?? ""]));
    });
  });
}
