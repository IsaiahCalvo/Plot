// The open-source swap walk: every swapped feature used the way Isaiah would,
// at 1440, 1024 and 390 wide, then keyboard only. Point it at a dev server
// whose PLOT_JOBS_ROOT holds the job `scripts/oss-swap-job.ts` writes:
//   node scripts/oss-swap-walk.mjs http://127.0.0.1:5802 docs/ui/build-v3/oss-swap after
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { openJob, resetJob, walkContext, workbookFiles } from "./lib/oss-walk-kit.mjs";
import { checkCornerMenu, checkModalTrap, checkTooltip } from "./lib/oss-walk-float.mjs";
import { checkCardPaste, checkExcelPaste, checkImports, descriptions, openCameraSchedule } from "./lib/oss-walk-grid.mjs";

const [baseUrl, outDir, label] = process.argv.slice(2);
if (!baseUrl || !outDir || !label) {
  throw new Error("Usage: node scripts/oss-swap-walk.mjs <base url> <out dir> <label>");
}
const ctx = walkContext({ baseUrl, outDir, label });
const executablePath = process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ executablePath });

const VIEWS = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];

async function step(name, run) {
  try {
    await run();
  } catch (error) {
    ctx.report(name, false, { threw: String(error?.message ?? error).split("\n")[0] });
  }
}

for (const view of VIEWS) {
  const { width, height, ...rest } = view;
  const page = await (await browser.newContext({ viewport: { width, height }, ...rest })).newPage();
  await openJob(page, baseUrl);
  await step(`tooltip-top-${width}`, () => checkTooltip(ctx, page, width));
  await step(`corner-menu-${width}`, () => checkCornerMenu(ctx, page, width));
  await step(`modal-trap-${width}`, () => checkModalTrap(ctx, page, width));
  // The schedule checks start from blank cells and a fresh load.
  await resetJob(baseUrl);
  await openJob(page, baseUrl);
  if (width === 1440) {
    await step(`excel-paste-${width}`, () => checkExcelPaste(ctx, page, width));
    await step("imports", () => checkImports(ctx, page, workbookFiles(ctx.scratch)));
    // Reload in the middle of editing: the pasted cells are on disk after the reload.
    await step("reload-mid-edit", async () => {
      const before = await descriptions(page);
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForSelector("[data-desk='sheet']");
      await openCameraSchedule(page);
      const after = await descriptions(page);
      ctx.report("reload-mid-edit", JSON.stringify(after) === JSON.stringify(before), { before: before?.slice(0, 2), after: after?.slice(0, 2) });
    });
  } else {
    await step(`excel-paste-${width}`, () => checkExcelPaste(ctx, page, width));
    if (width === 390) await step("card-paste-390", () => checkCardPaste(ctx, page));
  }
  await page.context().close();
}

// Keyboard only: open the shortcut sheet from the keyboard, Tab through it, leave with Esc.
await step("keyboard-only", async () => {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await openJob(page, baseUrl);
  await page.keyboard.press("Escape");
  await checkModalTrap(ctx, page, "keys");
  await page.close();
});

await browser.close();
const failed = ctx.results.filter((line) => !line.ok).map((line) => line.check);
console.log(JSON.stringify({ label, checks: ctx.results.length, failed }));
