// The viewport-owns walk: the owner's two comments on the hosted demo, used
// the way Isaiah would at 1440, 1280, 1024 and 390 wide, then keyboard only.
// 1. Devices, Shapes and Markers belong to the plan inside the Viewport: held
//    whole inside the frame on every drag, nudge and paste; old strays warned
//    and pulled back; Move plan moves every unlocked Layer, Lock plan holds
//    the PDF still. 2. Zone divider, the Elements group's fourth face.
// Also re-checks 529f7c1: the properties panel stays open until its chevron.
// Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/viewport-owns-walk.mjs http://127.0.0.1:5877 docs/ui/build-v3/viewport-owns
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { deviceNamed, devicesOutside, readJob, resetViewportJob, waitForJob } from "./lib/viewport-owns-kit.mjs";
import { checkEdgesAndCorners, checkPasteMany, checkReloadMidDrag, checkShiftNudge, checkTitleBlockDrag } from "./lib/viewport-owns-hold.mjs";
import { checkMovePlan, checkPlanLockMenus, checkPropsPanel, checkStray } from "./lib/viewport-owns-plan.mjs";
import { checkDivider, checkDividerKeys, checkElementsFace } from "./lib/viewport-owns-divider.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error("Usage: node scripts/viewport-owns-walk.mjs <base url> <out dir>");
}

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

async function pass(label, view, run, mode = "") {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseUrl });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  const file = await resetViewportJob(baseUrl, mode);
  await openJob(page, baseUrl);
  try {
    await run(ctx, page, file);
  } catch (error) {
    ctx.report(`${label}-threw`, false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

async function reopen(page) {
  await page.waitForSelector("[data-open-path], [data-desk='sheet']");
  if (await page.$("[data-open-path]")) await page.click("[data-open-path]");
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(400);
}

async function desk(ctx, page, file) {
  await ctx.shot(page, "open");
  await checkElementsFace(ctx, page);
  await checkPropsPanel(ctx, page);
  await checkTitleBlockDrag(ctx, page, file);
  await checkEdgesAndCorners(ctx, page, file);
  await checkShiftNudge(ctx, page, file);
  await checkPasteMany(ctx, page, file);
  await checkMovePlan(ctx, page, file);
  await checkPlanLockMenus(ctx, page, file);
  await checkDivider(ctx, page, file);
  await checkReloadMidDrag(ctx, page, file, reopen);
}

await pass("desk-1440", { width: 1440, height: 900 }, desk);
await pass("desk-1280", { width: 1280, height: 800 }, async (ctx, page, file) => {
  await checkPropsPanel(ctx, page);
  await checkTitleBlockDrag(ctx, page, file);
});
await pass("desk-1024", { width: 1024, height: 768 }, desk);
await pass("stray-1440", { width: 1440, height: 900 }, checkStray, "stray");
await pass("stray-1024", { width: 1024, height: 768 }, checkStray, "stray");
await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page, file) => {
  await ctx.shot(page, "sheet");
  const outside = devicesOutside(readJob(file));
  ctx.report("phone-opens-inside", outside.length === 0, { outside });
  await page.click('[data-phone-stop="tools"]').catch(() => {});
  await page.waitForTimeout(300);
  const drawer = await page.evaluate(() => document.querySelector(".phone-drawer")?.textContent?.replace(/\s+/g, " ") ?? "");
  // The phone's Tools are on-site markup; Walls, Zones and dividers are desk work there too (phone-bar.ts).
  ctx.report("phone-tools-leave-elements-to-desk", !/Zone|Wall/.test(drawer) && /Line/.test(drawer), { drawer: drawer.slice(0, 160) });
  await ctx.shot(page, "tools");
});
await pass("keys-1440", { width: 1440, height: 900 }, async (ctx, page, file) => {
  await checkDividerKeys(ctx, page);
  // Keyboard only: pick everything, Shift+arrow far past the left edge; the pick stops there whole.
  const before = readJob(file);
  const gap = deviceNamed(before, "C-1-03").placement.xIn - deviceNamed(before, "C-1-04").placement.xIn;
  await page.locator("[data-desk='sheet']").focus();
  await page.keyboard.press("Control+a");
  for (let i = 0; i < 80; i += 1) await page.keyboard.press("Shift+ArrowLeft");
  const job = await waitForJob(file, (j) => deviceNamed(j, "C-1-04").placement.xIn < 1, 5000);
  const kept = deviceNamed(job, "C-1-03").placement.xIn - deviceNamed(job, "C-1-04").placement.xIn;
  ctx.report("keys-pick-held-together", devicesOutside(job).length === 0 && Math.abs(kept - gap) < 1e-6, { gap, kept, outside: devicesOutside(job) });
  await ctx.shot(page, "keys-pick-at-left-edge");
  await page.keyboard.press("Control+z");
  const undone = await waitForJob(file, (j) => Math.abs(deviceNamed(j, "C-1-04").placement.xIn - deviceNamed(before, "C-1-04").placement.xIn) < 1e-6);
  ctx.report("keys-nudge-burst-one-undo", Math.abs(deviceNamed(undone, "C-1-04").placement.xIn - deviceNamed(before, "C-1-04").placement.xIn) < 1e-6);
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
