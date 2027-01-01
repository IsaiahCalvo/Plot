// The floor areas walk (KAL-719): draw, set, move, resize, nudge, overlap, undo, redo,
// remove and reload floor areas on a plan Sheet, the way a designer would, at 1440 wide.
// It owns its dev server and a throwaway jobs root (walk-env.mjs):
//   node scripts/floor-areas-walk.mjs [out dir]
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { startWalkServer } from "./lib/walk-env.mjs";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";
import { walkContext } from "./lib/oss-walk-kit.mjs";
import { checkDraw, checkFields, checkMoveResize, checkOverlapRemove, checkReload } from "./lib/floor-areas-steps.mjs";

const outDir = process.argv[2] ?? path.join(tmpdir(), "plot-floor-areas-walk");
const server = await startWalkServer();
process.on("exit", () => void server.stop());
const plot = (...args) => execFileSync(process.execPath, ["bin/plot.mjs", "--root", server.jobsRoot, ...args], { encoding: "utf8" });
plot("job", "new", "W", "--name", "Floor Walk");
plot("sheet", "plan", "W", "B01", "--file", path.join(process.cwd(), "test", "fixtures", "titled-plan.jpg"));
// One camera on the left half of the plan, one on the right.
plot("device", "add", "W", "--block", "C", "--sheet", "B01", "--at", "4,5", "--at", "20,5");
const file = path.join(server.jobsRoot, "W", "Floor Walk.plt");

/** The job as saved, and B01 in it. */
const job = {
  read: () => JSON.parse(readFileSync(file, "utf8")),
  b01: () => job.read().sections.flatMap((s) => s.sheets).find((s) => s.id === "B1"),
  areas: () => job.b01().floorAreas ?? [],
  floorOf: (x) => job.read().devices.find((d) => d.placement.kind === "placed" && Math.abs(d.placement.xIn - x) < 0.01)?.buildingFloor,
  /** Waits until the saved job passes the test, or gives up and returns false. */
  async until(test, ms = 6000) {
    const stop = Date.now() + ms;
    while (Date.now() < stop) {
      try {
        if (test()) return true;
      } catch {}
      await new Promise((r) => setTimeout(r, 150));
    }
    return false;
  },
};

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = walkContext({ baseUrl: server.baseUrl, outDir, label: "floor-areas-1440" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));

async function openB01() {
  await page.waitForSelector("[data-desk='sheet']");
  await page.click('[data-sheet-tab="B1"]');
  await page.waitForFunction(() => document.querySelector("[data-desk]")?.getAttribute("data-sheet-id") === "B1");
  await page.waitForTimeout(500);
}

try {
  await gotoApp(page, server.baseUrl);
  await page.click("[data-open-path]");
  await openB01();
  await checkDraw(ctx, page, job);
  await checkFields(ctx, page, job);
  await checkMoveResize(ctx, page, job);
  await checkOverlapRemove(ctx, page, job);
  await checkReload(ctx, page, job, async () => {
    await reloadApp(page);
    if (await page.$("[data-open-path]")) await page.click("[data-open-path]");
    await openB01();
  });
} catch (error) {
  ctx.report("walk-threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
  await ctx.shot(page, "threw").catch(() => {});
}
await browser.close();
await server.stop();
const failed = ctx.results.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: ctx.results.length, failed: failed.map((line) => line.check) }));
process.exitCode = failed.length ? 1 : 0;
