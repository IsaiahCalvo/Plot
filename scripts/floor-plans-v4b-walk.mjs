// The second floor-plans walk: on the demo office's B01, draw a home run,
// drag a camera it serves (the route follows, live and on release), undo,
// window-pick and copy and paste a route, rotate one, drop a camera on
// another's spot (both symbols show, Issue gives a quiet note), refresh,
// and look at it on a phone. Point it at a dev server whose PLOT_JOBS_ROOT is
// a fresh temp folder (never a real jobs folder); it writes the job itself:
//   node scripts/floor-plans-v4b-walk.mjs http://127.0.0.1:5931 docs/ui/build-v4/floor-plans/round-2
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { readJob, resetPathwaysJob } from "./lib/pathways-kit.mjs";
import { checkCopyPaste, checkFollow, checkRotate, checkSameSpot, checkTypedMove } from "./lib/floor-plans-v4b-checks.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/floor-plans-v4b-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  const file = await resetPathwaysJob(baseUrl);
  await openJob(page, baseUrl);
  try {
    await run(ctx, page, file);
  } catch (error) {
    ctx.report("threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page, file) => {
  await checkFollow(ctx, page, file);
  await checkCopyPaste(ctx, page, file);
  await checkRotate(ctx, page, file);
  await checkTypedMove(ctx, page, file);
  await checkSameSpot(ctx, page, file);
  // Refresh: the stack still shows two symbols, from the saved job.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(600);
  const marks = await page.$$eval('.device-mark[aria-label^="C-1-01,"], .device-mark[aria-label^="C-1-02,"]', (els) => els.map((el) => el.getBoundingClientRect().left));
  ctx.report("refresh-keeps-both", marks.length === 2 && Math.abs(marks[0] - marks[1]) > 4, { marks, saved: readJob(file).devices.length });
  await ctx.shot(page, "after-refresh");
});

await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await page.waitForTimeout(400);
  const marks = await page.$$eval(".device-mark", (els) => els.length);
  ctx.report("phone-opens-plan", marks > 0, { marks });
  await ctx.shot(page, "sheet");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
