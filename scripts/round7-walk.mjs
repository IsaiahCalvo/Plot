// Round 7's walk: the dock flyouts on Floating UI, a two-line Description, the
// Notes frame in empty paper, a read-only tab, and the one keymap, used the
// way Isaiah would at 1440, 1024 and 390 wide, then keyboard only. Point it at
// a dev server whose PLOT_JOBS_ROOT is a fresh temp folder (never a real jobs
// folder); it writes the job itself (`scripts/round7-job.ts`):
//   node scripts/round7-walk.mjs http://127.0.0.1:5877 docs/ui/build-v3/round-7
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { checkFlyoutFollows, checkFlyouts } from "./lib/round7-flyouts.mjs";
import { checkDescription, checkNotesSpot, checkPhoneCard } from "./lib/round7-edits.mjs";
import { checkReadOnlyTab } from "./lib/round7-readonly.mjs";
import { checkKeyboard } from "./lib/round7-keys.mjs";
import { resetRound7 } from "./lib/round7-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error("Usage: node scripts/round7-walk.mjs <base url> <out dir>");
}

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseUrl });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  await resetRound7(baseUrl);
  await openJob(page, baseUrl);
  try {
    await run(ctx, page, width);
  } catch (error) {
    ctx.report(`${label}-threw`, false, { threw: String(error?.message ?? error).split("\n")[0] });
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page, width) => {
  await checkFlyouts(ctx, page, width);
  await checkFlyoutFollows(ctx, page, { width, height: 900 }, { width: 1180, height: 700 });
  await checkDescription(ctx, page, width);
  await checkNotesSpot(ctx, page, width, "B1");
  await checkNotesSpot(ctx, page, width, "B2", { full: true });
});
await pass("desk-1024", { width: 1024, height: 768 }, async (ctx, page, width) => {
  await checkFlyouts(ctx, page, width);
  await checkDescription(ctx, page, width);
  await checkNotesSpot(ctx, page, width, "B1");
});
await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page, width) => {
  await ctx.shot(page, "phone-sheet");
  await checkPhoneCard(ctx, page);
  await checkNotesSpot(ctx, page, width, "B1");
});
await pass("keys-1440", { width: 1440, height: 900 }, (ctx, page, width) => checkKeyboard(ctx, page, width));
{
  const ctx = walkContext({ baseUrl, outDir, label: "readonly" });
  await resetRound7(baseUrl);
  await checkReadOnlyTab(ctx, browser, baseUrl, openJob, 1440, 900);
  await checkReadOnlyTab(ctx, browser, baseUrl, openJob, 1024, 768);
  all.push(...ctx.results);
}

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
