// Mounting heights walk (T14, T15): open the Typicals panel, change the job's
// card reader height, see the editor say what Plot moved, try bad input,
// reset, reload. Point it at a dev server whose PLOT_JOBS_ROOT is a scratch
// folder (never a real jobs folder):
//   node scripts/heights-walk.mjs http://127.0.0.1:5897 <out dir>
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { openPane, openSheetTab, resetTypicalsJob, waitSaved } from "./lib/typicals-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/heights-walk.mjs <base url> <out dir>");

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
    await run(ctx, page);
  } catch (error) {
    ctx.report("threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

const movesText = (page) => page.evaluate(() => document.querySelector("[data-ty-moves]")?.innerText ?? "");

async function setHeight(page, kind, value) {
  const input = page.locator(`[data-ty-height="${kind}"]`);
  await input.click();
  await input.fill(value);
  await input.press("Enter");
  await page.waitForTimeout(500);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  await openPane(page, "typicals");
  await page.click('[data-ty-open="demo-typical-a1"]');
  await page.waitForTimeout(300);
  ctx.report("editor-before", /Every part sits at its set height/.test(await movesText(page)), { text: await movesText(page) });
  await page.click("[data-ty-heights-open]");
  await page.waitForTimeout(400);
  await ctx.shot(page, "heights-fold");
  await setHeight(page, "cardReader", "52");
  const saved = await page.evaluate(() => document.querySelector('[data-ty-height="cardReader"]')?.value);
  ctx.report("height-set", saved === "52", { saved });
  await ctx.shot(page, "heights-changed");
  const moves = await movesText(page);
  ctx.report("editor-says-move", moves.includes("Plot moved the card reader down to 48 in so it stays within reach range."), { moves });
  await page.locator("[data-ty-moves]").scrollIntoViewIfNeeded();
  await ctx.shot(page, "editor-move");
  // Bad words: an error in words, nothing saved.
  await setHeight(page, "horn", "tall");
  const error = await page.evaluate(() => document.querySelector("[data-ty-error]")?.textContent ?? "");
  ctx.report("bad-height-refused", error === "Type the height in inches, like 42.", { error });
  await ctx.shot(page, "bad-height");
  await setHeight(page, "horn", "900");
  const range = await page.evaluate(() => document.querySelector("[data-ty-error]")?.textContent ?? "");
  ctx.report("out-of-range-refused", /between 0 and 240 in above the floor/.test(range), { range });
  await page.keyboard.press("Escape");
  await waitSaved(page);
  await openSheetTab(page, "L1").catch(() => {});
  await ctx.shot(page, "detail-sheet");
  await page.reload({ waitUntil: "networkidle" });
  await page.click("[data-open-path]").catch(() => {});
  await page.waitForSelector("[data-desk='sheet']");
  await openPane(page, "typicals");
  const kept = await page.evaluate(() => document.querySelector('[data-ty-height="cardReader"]')?.value);
  ctx.report("height-kept-after-reload", kept === "52", { kept });
  await page.click('[data-ty-fold="heights"] > summary').catch(() => {});
  await page.click('[data-ty-height-reset="cardReader"]');
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => document.querySelector('[data-ty-height="cardReader"]')?.value);
  ctx.report("reset", back === "42", { back });
});

await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await openPane(page, "typicals").catch(() => {});
  await page.click('[data-ty-fold="heights"] > summary').catch(() => {});
  await page.waitForTimeout(300);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ctx.report("no-side-scroll", wide);
  await ctx.shot(page, "heights-fold");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
