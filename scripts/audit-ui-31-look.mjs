// UI audit 31: a picked door's right-click menu, the Dimension and Measure
// prompts, the Text box Size list, then the Sheet tabs, their menu and the
// Sheets panel at 1366 x 768, and the same at 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-31-look.mjs http://127.0.0.1:5931 docs/ui/audit-ui/round-31 [width height [only [prefix]]]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", only = "", prefix = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-31-look.mjs <base url> <out dir> [width height [only [prefix]]]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await gotoApp(page, baseUrl);
await page.evaluate(() => sessionStorage.clear());
await reloadApp(page);
await page.click("[data-open-path]");
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(800);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${outDir}/${prefix}${name}-${width}.png` });
const facts = { width, errors, steps: [] };
const text = (sel) => page.locator(sel).first().innerText().catch(() => "");
const note = async (what) => {
  const prompt = await text(".cmd-prompt, [data-cmd-prompt], .command-prompt");
  facts.steps.push({ what, prompt });
};
const arm = async (tool) => {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(200);
  const button = page.locator(`[data-desk-tool="${tool}"]:visible`).first();
  if (await button.count()) await button.click();
  else {
    await page.locator('[data-flyout="g-annotate"]').first().click();
    await wait(300);
    await page.locator(`[data-desk-tool="${tool}"]:visible`).first().click();
  }
  await wait(400);
};
const want = (part) => !only || only.split(",").includes(part);

if (!phone) {
  const frame = await page.locator("[data-desk] .viewport-edge").first().boundingBox();
  const at = (fx, fy) => ({ x: frame.x + frame.width * fx, y: frame.y + frame.height * fy });
  if (want("door") || want("annotate") || want("text")) {
    await page.mouse.dblclick(at(0.5, 0.92).x, at(0.5, 0.92).y);
    await wait(700);
  }
  const mid = at(0.39, 0.80);
  if (want("door")) {
    await arm("wall");
    for (const c of [at(0.30, 0.80), at(0.48, 0.80), at(0.48, 0.95), at(0.30, 0.95), at(0.30, 0.80)]) {
      await page.mouse.click(c.x, c.y);
      await wait(200);
    }
    await page.keyboard.press("Enter");
    await arm("opening");
    await page.mouse.click(mid.x, mid.y);
    await wait(300);
    await page.mouse.click(mid.x, mid.y + 20);
    await wait(400);
    await page.keyboard.press("Escape");
    await wait(300);
    await page.mouse.click(mid.x, mid.y);
    await wait(500);
    await page.mouse.click(mid.x, mid.y, { button: "right" });
    await wait(400);
    facts.doorMenu = await text(".canvas-menu, .ctx-menu, [data-context-menu]");
    await shot("a1-door-menu");
    const hide = page.locator('[data-canvas-item="hide"]').first();
    if (prefix && (await hide.count())) {
      await hide.click();
      await wait(500);
      facts.afterHide = { toast: await text(".toast, [role=status]"), openings: await page.locator("[data-opening-id], .wall-opening").count() };
      await shot("a2-door-hidden");
      await page.keyboard.press("Control+z");
      await wait(300);
    }
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  }
  if (want("annotate")) {
    await arm("dimension");
    await note("dimension armed");
    await shot("b1-dimension-armed");
    const d1 = at(0.30, 0.70);
    await page.mouse.click(d1.x, d1.y);
    await wait(250);
    await note("dimension after first click");
    await shot("b2-dimension-second");
    await arm("measure");
    await note("measure armed");
    await shot("b3-measure-armed");
    await page.mouse.click(at(0.55, 0.6).x, at(0.55, 0.6).y);
    await wait(250);
    await note("measure after first click");
    await page.keyboard.press("Escape");
  }
  if (want("text")) {
    await arm("text");
    await shot("c1-text-armed");
    facts.sizeList = await page.locator('[data-next-paint="size"] option').allInnerTexts().catch(() => []);
  }
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
}
await import("./audit-ui-31-sheets.mjs").then((m) => m.lookAtSheets({ page, wait, shot, facts, phone, want, text }));
facts.sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
console.log(JSON.stringify(facts, null, 1));
await browser.close();
