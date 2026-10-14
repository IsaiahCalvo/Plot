// UI audit 30: a picked door's Layer row and right-click menu, then the
// Annotate tools on B01 (Dimension, Measure, Text, Callout, Match line, Arrow,
// Pen, Freehand) at 1366 x 768, and the phone's Annotate tiles at 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-30-look.mjs http://127.0.0.1:5930 docs/ui/audit-ui/round-30 [width height]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", only = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-30-look.mjs <base url> <out dir> [width height]");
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
const shot = (name) => page.screenshot({ path: `${outDir}/${name}-${width}.png` });
const facts = { width, errors, steps: [] };
const note = async (what) => {
  const prompt = await page.locator(".cmd-prompt, [data-cmd-prompt], .command-prompt").first().innerText().catch(() => "");
  const bar = await page.locator(".cmd-bar, [data-command-bar]").first().innerText().catch(() => "");
  const panel = (await page.locator(".pp-sect:visible").allInnerTexts().catch(() => [])).join(" | ");
  facts.steps.push({ what, prompt, bar: bar.slice(0, 300), panel: panel.slice(0, 600) });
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

if (phone) {
  const draw = page.locator('[data-phone-stop="draw"], [data-phone-stop="tools"]').first();
  if (await draw.isVisible().catch(() => false)) await draw.click();
  await wait(500);
  await page.mouse.wheel(0, 600);
  await shot("c1-phone-annotate");
  for (const tool of ["dimension", "measure"]) {
    const button = page.locator(`[data-desk-tool="${tool}"]:visible`).first();
    if (!(await button.count())) continue;
    await button.click();
    await wait(500);
    await note(`phone ${tool} armed`);
    await shot(`c2-phone-${tool}-armed`);
    await page.keyboard.press("Escape");
    if (await draw.isVisible().catch(() => false)) await draw.click();
    await wait(400);
  }
  facts.sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
} else {
  const frame = await page.locator("[data-desk] .viewport-edge").first().boundingBox();
  const at = (fx, fy) => ({ x: frame.x + frame.width * fx, y: frame.y + frame.height * fy });
  await page.mouse.dblclick(at(0.5, 0.92).x, at(0.5, 0.92).y);
  await wait(700);
  const mid = at(0.39, 0.80);
  if (!only || only === "door") {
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
    await note("door picked");
    await shot("a1-door-picked");
    facts.doorLayer = await page.locator(".pp-row:has-text('Layer')").first().innerHTML().catch(() => "");
    await page.mouse.click(mid.x, mid.y, { button: "right" });
    await wait(400);
    facts.menu = await page.locator(".ctx-menu, [data-context-menu]").first().innerText().catch(() => "");
    await shot("a2-door-menu");
    await page.keyboard.press("Escape");
  }
  if (!only || only === "annotate") {
    await page.locator('[data-flyout="g-annotate"]').first().click();
    await wait(300);
    await shot("b0-annotate-menu");
    await page.keyboard.press("Escape");
    await arm("dimension");
    await note("dimension armed");
    await shot("b1-dimension-armed");
    const d1 = at(0.30, 0.70), d2 = at(0.48, 0.70);
    await page.mouse.click(d1.x, d1.y);
    await wait(250);
    await note("dimension after first click");
    await page.mouse.move(d2.x, d2.y);
    await page.mouse.click(d2.x, d2.y);
    await wait(250);
    await note("dimension after second click");
    await shot("b2-dimension-second");
    await page.mouse.click(d2.x, d2.y - 30);
    await wait(500);
    await note("dimension placed");
    await shot("b3-dimension-placed");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.mouse.click((d1.x + d2.x) / 2, d1.y - 30);
    await wait(500);
    await note("dimension picked");
    await shot("b4-dimension-picked");
    await arm("measure");
    await note("measure armed");
    await shot("b5-measure-armed");
    for (const p of [at(0.55, 0.60), at(0.70, 0.60), at(0.70, 0.80)]) {
      await page.mouse.click(p.x, p.y);
      await wait(250);
    }
    await page.keyboard.press("Enter");
    await wait(400);
    await note("measure done");
    await shot("b6-measure-done");
    await arm("text");
    await note("text armed");
    await shot("b7-text-armed");
    await arm("callout");
    await note("callout armed");
    await shot("b8-callout-armed");
    await arm("matchline");
    await note("matchline armed");
    await shot("b9-matchline-armed");
    await arm("freehand");
    await note("freehand armed");
    await shot("b10-freehand-armed");
  }
}
console.log(JSON.stringify(facts, null, 1));
await browser.close();
