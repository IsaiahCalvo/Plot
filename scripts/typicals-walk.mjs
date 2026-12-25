// The Typicals walk: split bubbles, Typical and Cable on a Device, the
// Typicals panel, detail Sheets, pictures, the library, the schedule grid and
// Issue's TBD list, used the way Isaiah would at 1440, 1024 and 390 wide, then
// keyboard only. Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp
// folder (never a real jobs folder); it writes the job itself:
//   node scripts/typicals-walk.mjs http://127.0.0.1:5891 docs/ui/build-v3/typicals
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { resetTypicalsJob, openSheetTab, openPane } from "./lib/typicals-walk-kit.mjs";
import { checkBubbles, checkPanelCable, checkPanelTypical } from "./lib/typicals-walk-device.mjs";
import { checkDetailGrows, checkNewAndRenumber, checkPartsPinLibrary, checkPictures } from "./lib/typicals-walk-pane.mjs";
import { checkGrid, checkIssue, checkKeyboard, checkPhone, checkReload } from "./lib/typicals-walk-rest.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error("Usage: node scripts/typicals-walk.mjs <base url> <out dir>");
}

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  await resetTypicalsJob(baseUrl);
  await openJob(page, baseUrl);
  try {
    await run(ctx, page, width);
  } catch (error) {
    ctx.report(`${label}-threw`, false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  await checkBubbles(ctx, page);
  await checkPanelTypical(ctx, page);
  await checkPanelCable(ctx, page);
  await checkNewAndRenumber(ctx, page);
  await checkDetailGrows(ctx, page);
  await checkPictures(ctx, page);
  await checkPartsPinLibrary(ctx, page);
  await checkGrid(ctx, page);
  await checkIssue(ctx, page);
  await checkReload(ctx, page);
});
await pass("desk-1024", { width: 1024, height: 768 }, async (ctx, page) => {
  await checkBubbles(ctx, page);
  await openPane(page, "typicals");
  await page.click("[data-ty-open]");
  await ctx.shot(page, "pane-editor");
  await openSheetTab(page, "L1");
  await ctx.shot(page, "detail-l01");
  await checkIssue(ctx, page);
});
await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, (ctx, page) => checkPhone(ctx, page));
await pass("keys-1440", { width: 1440, height: 900 }, (ctx, page) => checkKeyboard(ctx, page));

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
