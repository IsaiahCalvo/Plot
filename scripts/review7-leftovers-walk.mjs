// The seventh review's leftovers, walked the way Isaiah would: the two-tab lock
// on Web Locks (and its fallback), Find over the grid's rooms, the phone's
// paper, the vertex menu, Tab order and the revisions list, at 1440, 1024 and
// 390 wide and keyboard only. Point it at a dev server whose PLOT_JOBS_ROOT is a
// fresh temp folder (never a real jobs folder); it writes the job itself:
//   node scripts/review7-leftovers-walk.mjs http://127.0.0.1:5977 docs/ui/build-v3/review7-leftovers [demo url]
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { walkContext } from "./lib/oss-walk-kit.mjs";
import { resetRound7 } from "./lib/round7-kit.mjs";
import { checkFallbackLock, checkWebLock, openPlot } from "./lib/r7l-lock.mjs";
import { checkFindRooms, checkPhonePaper, checkVertexMenu } from "./lib/r7l-checks.mjs";
import { checkRevisions, checkRevisionsByKeys, checkShiftTabStart, checkTabOrder } from "./lib/r7l-keys.mjs";
import { checkDemoLock } from "./lib/r7l-demo.mjs";

const [baseUrl, outDir, demoUrl] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error("Usage: node scripts/review7-leftovers-walk.mjs <base url> <out dir>");
}

const executablePath = process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = existsSync(executablePath) ? await chromium.launch({ executablePath }) : await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const all = [];

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  await resetRound7(baseUrl);
  await openPlot(page, baseUrl);
  try {
    await run(ctx, page, width);
  } catch (error) {
    ctx.report(`${label}-threw`, false, { threw: String(error?.message ?? error).split("\n")[0] });
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page, width) => {
  await checkTabOrder(ctx, page, width);
  await checkFindRooms(ctx, page, width);
  await checkVertexMenu(ctx, page, width);
});
await pass("desk-1440-revisions", { width: 1440, height: 900 }, (ctx, page, width) => checkRevisions(ctx, page, width));
await pass("desk-1024", { width: 1024, height: 768 }, async (ctx, page, width) => {
  await checkTabOrder(ctx, page, width);
  await checkFindRooms(ctx, page, width);
  await checkVertexMenu(ctx, page, width);
});
await pass("desk-1024-revisions", { width: 1024, height: 768 }, (ctx, page, width) => checkRevisions(ctx, page, width));
await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page, width) => {
  await checkPhonePaper(ctx, page);
  await checkFindRooms(ctx, page, width);
});
await pass("keys-1440", { width: 1440, height: 900 }, async (ctx, page, width) => {
  await checkShiftTabStart(ctx, page, width);
  await checkRevisionsByKeys(ctx, page);
});
{
  const ctx = walkContext({ baseUrl, outDir, label: "two-tabs" });
  await resetRound7(baseUrl);
  await checkWebLock(ctx, browser, baseUrl);
  await checkFallbackLock(ctx, browser, baseUrl);
  // Optional: the hosted demo, served by `vite -c vite.demo.config.ts`, at its demo.html.
  if (demoUrl) await checkDemoLock(ctx, browser, demoUrl);
  all.push(...ctx.results);
}

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
