// Handles v2 as Isaiah sees them (docs/research/handles-rotate-anchor.md sections 7 and 8):
// Survey's zoom speed and how handles change size with the zoom, side by side with
// Survey's own sizing code, and the camera's pin snapping to the lens circle's center.
//   node scripts/handles-v2-look.mjs <base url> <throwaway jobs root> <shots dir> [width height]
// The job is written by scripts/handles-look-job.ts (a rectangle, a circle and a camera).
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, jobsRoot, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !jobsRoot || !outDir || /OneDrive|Plot-jobs/.test(jobsRoot)) {
  throw new Error("Usage: node scripts/handles-v2-look.mjs <base url> <throwaway jobs root> <shots dir> [width height]");
}
mkdirSync(outDir, { recursive: true });
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
execFileSync(process.execPath, [path.join(repo, "scripts/handles-v2-look-job.ts"), jobsRoot], { encoding: "utf8" });
const file = path.join(jobsRoot, "HandlesV2", "HandlesV2.plt");

let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name, clip) => page.screenshot({ path: path.join(outDir, `${String((n += 1)).padStart(2, "0")}-${name}.png`), ...(clip ? { clip } : {}) });
const wait = (ms) => page.waitForTimeout(ms);
const open = async () => {
  await page.goto(`${base}/?plot=HandlesV2/HandlesV2.plt`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-open-sheet="B1"]')?.click());
  await page.waitForSelector("[data-shape-layer] [data-shape-id]", { timeout: 60000 });
  await wait(1200);
};

try {
  await open();
  // HANDLES_LOOK_ONLY=camera runs just the camera's pin.
  const only = process.env.HANDLES_LOOK_ONLY ?? "";
  const zoom = await import("./lib/handles-v2-zoom.mjs");
  if (!only) await zoom.run({ page, shot, check, wait, file, outDir, browser });
  const cull = await import("./lib/handles-v2-cull.mjs");
  if (!only) await cull.run({ page, check, wait, outDir, browser });
  const boxes = await import("./lib/handles-v2-boxes.mjs");
  if (!only || only === "boxes") await boxes.run({ page, shot, check, wait, file });
  const cam = await import("./lib/handles-v2-camera.mjs");
  if (!only || only === "camera") await cam.run({ page, shot, check, wait, file, open });
} catch (error) {
  console.log("FAIL", error?.stack ?? error);
  failures += 1;
} finally {
  await shot("end");
  await browser.close();
}
check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(" | ")})`);
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
