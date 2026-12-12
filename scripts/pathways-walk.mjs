// The pathways walk: draw a home run through three cameras to the IDF, a
// conduit, J-hooks and a tray on B01 of the demo office, the way Isaiah would,
// then check the lengths on the Camera Schedule, undo, refresh and reopen,
// pick and reshape a route, and issue the PDF. Desktop 1440 and a 390 phone.
// Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder (never
// a real jobs folder); it writes the job itself:
//   node scripts/pathways-walk.mjs http://127.0.0.1:5931 docs/ui/build-v4/floor-plans/pathways
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { resetPathwaysJob } from "./lib/pathways-kit.mjs";
import { checkCloseUp, checkDraw, checkEdit, checkIssue, checkPhone, checkReopen, checkSchedule } from "./lib/pathways-checks.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error("Usage: node scripts/pathways-walk.mjs <base url> <out dir>");
}

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, ...rest });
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
  await checkDraw(ctx, page, file);
  await checkSchedule(ctx, page, file);
  await checkEdit(ctx, page, file);
  await checkReopen(ctx, page, file);
  await checkIssue(ctx, page, file);
  await checkCloseUp(ctx, page);
});
await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, (ctx, page, file) => checkPhone(ctx, page, file));

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
