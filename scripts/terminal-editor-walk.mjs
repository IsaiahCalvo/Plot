// The terminal editor walk: Isaiah's two examples end to end in the app, with
// undo and redo after each step, a reload, a phone at 390 wide, and keyboard
// only. Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder
// (never a real jobs folder); it writes the job itself:
//   node scripts/terminal-editor-walk.mjs http://127.0.0.1:5893 docs/ui/build-v3/terminal-editor
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { checkOsdp } from "./lib/terminal-walk-osdp.mjs";
import { checkPhone, checkReload, checkRex } from "./lib/terminal-walk-rex.mjs";
import { checkKeyboard } from "./lib/terminal-walk-keys.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/terminal-editor-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

async function pass(label, view, run, reset = true) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  if (reset) await resetTypicalsJob(baseUrl);
  await openJob(page, baseUrl);
  try {
    await run(ctx, page);
  } catch (error) {
    ctx.report(`${label}-threw`, false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  await checkOsdp(ctx, page);
  await page.keyboard.press("Escape");
  await checkRex(ctx, page);
  await checkReload(ctx, page, baseUrl);
});
await pass("phone-390", { width: 1280, height: 844, hasTouch: true, deviceScaleFactor: 2 }, (ctx, page) => checkPhone(ctx, page));
await pass("keys-1440", { width: 1440, height: 900 }, (ctx, page) => checkKeyboard(ctx, page));

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
