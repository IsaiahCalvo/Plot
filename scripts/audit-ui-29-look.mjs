// UI audit 29: Rayon's Elements on B01 (Wall, Opening, Zone), at 1366 x 768,
// and the phone's Elements tiles at 390 x 844. Point it at a dev server whose
// PLOT_JOBS_ROOT is a throwaway folder holding the Sample School
// (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-29-look.mjs http://127.0.0.1:5929 docs/ui/audit-ui/round-29 [width height]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-29-look.mjs <base url> <out dir> [width height]");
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
  const panel = (await page.locator(".pp-sect:visible").allInnerTexts().catch(() => [])).join(" | ");
  facts.steps.push({ what, prompt, panel: panel.slice(0, 600) });
};

if (phone) {
  const draw = page.locator('[data-phone-stop="draw"], [data-phone-stop="tools"]').first();
  if (await draw.isVisible().catch(() => false)) await draw.click();
  await wait(500);
  await shot("c1-phone-elements");
  const wall = page.locator('[data-desk-tool="wall"]:visible').first();
  if (await wall.count()) {
    await wall.click();
    await wait(500);
    await note("phone wall armed");
    await shot("c2-phone-wall-armed");
  }
  facts.sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
} else {
  const frame = await page.locator("[data-desk] .viewport-edge").first().boundingBox();
  const at = (fx, fy) => ({ x: frame.x + frame.width * fx, y: frame.y + frame.height * fy });
  await page.mouse.dblclick(at(0.5, 0.92).x, at(0.5, 0.92).y);
  await wait(700);
  await page.locator('[data-desk-tool="wall"]:visible').first().click();
  await wait(400);
  await note("wall armed");
  await shot("c1-wall-armed");
  // A room: four corners and back to the first.
  const corners = [at(0.30, 0.80), at(0.48, 0.80), at(0.48, 0.95), at(0.30, 0.95), at(0.30, 0.80)];
  for (const [i, c] of corners.entries()) {
    await page.mouse.click(c.x, c.y);
    await wait(200);
    if (i === 1) await note("wall after one click");
  }
  await page.keyboard.press("Enter");
  await wait(400);
  await page.keyboard.press("Escape");
  await wait(300);
  const mid = at(0.39, 0.80);
  await page.mouse.click(mid.x, mid.y);
  await wait(500);
  await note("wall picked");
  await shot("c2-wall-picked");
  await page.keyboard.press("Escape");
  await page.locator('[data-desk-tool="opening"]:visible').first().click();
  await wait(400);
  await note("opening armed");
  await shot("c3-opening-armed");
  await page.mouse.click(mid.x, mid.y);
  await wait(300);
  await note("opening after wall click");
  await page.mouse.click(mid.x, mid.y + 20);
  await wait(500);
  await note("opening placed");
  await shot("c4-opening-placed");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.mouse.click(mid.x, mid.y);
  await wait(500);
  await note("door picked");
  await shot("c5-door-picked");
  facts.barOnDoor = await page.locator(".sel-bar-words").first().innerText().catch(() => "");
  facts.barButtons = await page.locator("[data-sel-bar]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sel-bar")));
  // The bar's Delete takes the door alone; the Wall stays picked with no openings.
  await page.locator('[data-sel-bar="delete"]').first().click().catch(() => {});
  await wait(600);
  const side = at(0.30, 0.875);
  await page.mouse.click(side.x, side.y);
  await wait(500);
  await note("after bar delete, wall clicked");
  await shot("c5b-after-bar-delete");
  await page.keyboard.press("Escape");
  // Put a door back for the zone picture.
  await page.locator('[data-desk-tool="opening"]:visible').first().click();
  await wait(300);
  await page.mouse.click(mid.x, mid.y);
  await wait(300);
  await page.mouse.click(mid.x, mid.y + 20);
  await wait(400);
  await page.keyboard.press("Escape");
  await page.locator('[data-desk-tool="zone"]:visible').first().click();
  await wait(400);
  await note("zone armed");
  await shot("c6-zone-armed");
  const inside = at(0.39, 0.875);
  await page.mouse.click(inside.x, inside.y);
  await wait(600);
  await note("zone placed");
  await shot("c7-zone-placed");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.locator('[data-flyout="g-elements"]').first().click();
  await wait(300);
  await shot("c8-elements-menu");
}
console.log(JSON.stringify(facts, null, 1));
await browser.close();
