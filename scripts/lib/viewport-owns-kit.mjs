// Shared pieces of the viewport-owns walk (`scripts/viewport-owns-walk.mjs`,
// `test/viewport-owns-walk.test.ts`): the job, where things sit on the paper,
// and the frame they must stay inside. Paper facts are read from the saved
// .plt, the way the job reopens, not from the screen.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const JOB = "Viewport Owns";

/** Write the job afresh; `stray` leaves WAP-1-03 half under the frame, as an old file could. */
export async function resetViewportJob(baseUrl, mode = "") {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  const script = path.join(import.meta.dirname, "..", "viewport-owns-job.ts");
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", script, jobsRoot, ...(mode ? [mode] : [])], { stdio: "ignore" });
  return path.join(jobsRoot, JOB, `${JOB}.plt`);
}

export function readJob(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function sheetOf(job, id = "B1") {
  return job.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === id);
}

/** The frame's clear box in Viewport inches (sheet.ts viewportBoxInches and viewport-frame.ts at the 11x17 sizes: the 0.72 pt edge, halved). */
export function frameOf(sheet) {
  const w = sheet.template.paper.widthIn - (0.05 + 2.32 + 8.8 / 33) - 36 / 33;
  const h = sheet.template.paper.heightIn - (18 / 33) * 2;
  const inset = 0.72 / 33 / 2;
  return { x: inset, y: inset, w: w - inset * 2, h: h - inset * 2, r: 9 / 33 - inset };
}

/** Is the whole box inside the rounded clear box, with a hair of tolerance? */
export function boxInside(box, f, tol = 1e-4) {
  const { left, top, right, bottom } = box;
  if (left < f.x - tol || top < f.y - tol || right > f.x + f.w + tol || bottom > f.y + f.h + tol) return false;
  for (const [x, y] of [[left, top], [right, top], [right, bottom], [left, bottom]]) {
    const cx = Math.min(Math.max(x, f.x + f.r), f.x + f.w - f.r);
    const cy = Math.min(Math.max(y, f.y + f.r), f.y + f.h - f.r);
    if (Math.hypot(x - cx, y - cy) > f.r + tol) return false;
  }
  return true;
}

export function deviceBox(device) {
  const p = device.placement;
  return { left: p.xIn - p.widthIn / 2, top: p.yIn - p.heightIn / 2, right: p.xIn + p.widthIn / 2, bottom: p.yIn + p.heightIn / 2 };
}

export function deviceNamed(job, name) {
  return job.devices.find((device) => device.name === name);
}

/** Every placed Device on the Sheet that is not wholly inside the frame. */
export function devicesOutside(job, sheetId = "B1") {
  const frame = frameOf(sheetOf(job, sheetId));
  return job.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === sheetId && !boxInside(deviceBox(d), frame)).map((d) => d.name);
}

/** Wait until the job on disk says what we want, or give up and return what it says. */
export async function waitForJob(file, done, ms = 4000) {
  const until = Date.now() + ms;
  let job = readJob(file);
  while (!done(job) && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    job = readJob(file);
  }
  return job;
}

/** Client px for a point in Viewport inches, at whatever zoom the desk is at. */
export async function viewportMapper(page) {
  const vp = await page.evaluate(() => {
    const v = document.querySelector("[data-viewport]");
    const r = v.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, k: r.width / (v.offsetWidth / 96) };
  });
  return { ...vp, at: (xIn, yIn) => ({ x: vp.l + xIn * vp.k, y: vp.t + yIn * vp.k }) };
}

/** The center of a Device's mark on screen. */
export function markAt(page, name) {
  return page.evaluate((n) => {
    // A split bubble holds its cable and typical too: match the tag by its name part.
    const mark = [...document.querySelectorAll(".device-mark[data-device-id]")].find((m) => (m.querySelector(".device-label .tb-name") ?? m.querySelector(".device-label"))?.textContent?.trim() === n);
    if (!mark) return null;
    const r = mark.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, name);
}

/** Press, travel in steps, release: the way a hand drags. */
export async function dragBy(page, from, to, steps = 16) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
  }
  await page.mouse.up();
}

export function toastText(page) {
  return page.evaluate(() => document.querySelector(".toast")?.textContent?.trim() ?? "");
}

/**
 * Devices move only in Viewport mode (2026-10-02: a press in Sheet mode picks
 * the frame). From the Sheet, a double-click on the Device enters the Viewport
 * with it picked, the way he does it; already inside, nothing happens.
 */
export async function enterViewport(page, name) {
  const focus = () => page.locator("[data-desk]").first().getAttribute("data-focus").catch(() => "sheet");
  if ((await focus()) === "viewport") return true;
  const at = await markAt(page, name);
  if (!at) return false;
  await page.mouse.dblclick(at.x, at.y);
  const until = Date.now() + 3000;
  while (Date.now() < until && (await focus()) !== "viewport") await page.waitForTimeout(100);
  await page.waitForTimeout(250);
  return (await focus()) === "viewport";
}
