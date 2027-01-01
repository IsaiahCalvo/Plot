// The selection handles as Isaiah sees them (docs/research/handles-rotate-anchor.md):
// Survey's look, Visio's pin, draw.io's Shift and Ctrl, the turn about the pin,
// undo, a Device's turn, and AutoCAD's typed ROTATE left as it was.
//   node scripts/handles-look.mjs <base url> <jobs root> <shots dir> [width height]
// <jobs root> is a throwaway folder the dev server also serves (PLOT_JOBS_ROOT).
// The job is written by scripts/handles-look-job.ts. Pictures go in <shots dir>.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, jobsRoot, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !jobsRoot || !outDir || /OneDrive|Plot-jobs/.test(jobsRoot)) {
  throw new Error("Usage: node scripts/handles-look.mjs <base url> <throwaway jobs root> <shots dir> [width height]");
}
mkdirSync(outDir, { recursive: true });
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
execFileSync(process.execPath, [path.join(repo, "scripts/handles-look-job.ts"), jobsRoot], { encoding: "utf8" });
const file = path.join(jobsRoot, "Handles", "Handles.plt");
const phone = Number(w) < 600;

let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, ...(phone ? { hasTouch: true, isMobile: true } : {}) });
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name, clip) =>
  page.screenshot({ path: path.join(outDir, `${phone ? "phone" : "desk"}-${String((n += 1)).padStart(2, "0")}-${name}.png`), ...(clip ? { clip } : {}) });
const wait = (ms) => page.waitForTimeout(ms);

try {
  await page.goto(`${base}/?plot=Handles/Handles.plt`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-open-sheet="B1"]')?.click());
  await page.waitForSelector("[data-shape-layer] [data-shape-id]", { timeout: 60000 });
  await wait(1200);
  await shot("sheet");
  const steps = await import("./lib/handles-look-steps.mjs");
  await steps.run({ page, shot, check, wait, file, phone, w: Number(w), h: Number(h) });
} catch (error) {
  console.log("FAIL", error?.message ?? error);
  failures += 1;
} finally {
  await shot("end");
  await browser.close();
}
check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(" | ")})`);
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
