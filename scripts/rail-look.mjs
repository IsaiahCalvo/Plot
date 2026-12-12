// The right rail's doors in pictures (right-rail redesign, 2026-10-07): the
// whole window at 1440 x 900 and 390 wide, with More, the Project window, a
// list window and the dock's Tool sets open. Pictures go to docs/ui/right-rail/after/.
//
//   node scripts/rail-look.mjs [out dir]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { serveSite } from "./lib/rail-fit-serve.mjs";
import { stateKit } from "./lib/rail-fit-states.mjs";

const out = process.argv[2] ?? "docs/ui/right-rail/after";
mkdirSync(out, { recursive: true });
const site = await serveSite();
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());

async function open(width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`${site.url}?reset`);
  await page.waitForSelector(".props-panel", { state: "attached" });
  await page.waitForTimeout(2000);
  return page;
}

const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });

try {
  const page = await open(1440, 900);
  const k = stateKit(page);
  await k.sheet("B1");
  await shot(page, "desk-plan-nothing-picked");
  await page.locator('[data-rail-more="page"]').click();
  await k.settle(300);
  await shot(page, "desk-plan-more-open");
  await k.esc(1);
  await page.locator(".props-head .project-name").click();
  await k.settle(300);
  await shot(page, "desk-project-window");
  await k.esc(1);
  await page.locator('[data-flyout="g-sets"]').click();
  await k.settle(300);
  await shot(page, "desk-tool-sets-on-dock");
  await k.esc(1);
  await k.enterViewport();
  await k.device("C-1-02");
  await page.locator('[data-rail-more="device"]').click();
  await k.settle(300);
  await shot(page, "desk-camera-more-open");
  await k.esc(2);
  await page.keyboard.press("Alt+Digit2");
  await k.settle(300);
  await k.device("C-1-02");
  await shot(page, "desk-layers-open-camera-picked");
  await page.keyboard.press("Alt+Digit0");
  await k.esc(2);
  await page.keyboard.press("Control+k");
  await page.keyboard.type("opacity");
  await k.settle(300);
  await shot(page, "desk-search-finds-a-setting");
  await page.keyboard.press("Enter");
  await k.settle(500);
  await shot(page, "desk-search-took-him-there");
  await k.esc(2);
  await k.sheet("A2");
  await page.locator('[data-rail-window="front-legend"]').click();
  await k.settle(300);
  await shot(page, "desk-legend-rows-window");
  await k.esc(1);
  await k.sheet("B1");
  await k.titleBlock();
  await shot(page, "desk-title-block-mode");
  await page.close();

  const phone = await open(390, 844);
  await phone.evaluate(() => document.querySelector('[data-phone-stop="layers"], [data-phone-stop="props"]')?.click());
  await phone.waitForTimeout(500);
  await phone.evaluate(() => document.querySelector('[data-phone-pane="props"]')?.click());
  await phone.waitForTimeout(500);
  await shot(phone, "phone-rail-sheet");
  await phone.evaluate(() => document.querySelector('[data-rail-more="page"]')?.click());
  await phone.waitForTimeout(400);
  await shot(phone, "phone-more-open");
  await phone.close();
} finally {
  await browser.close();
  await site.stop();
}
console.log(`Pictures in ${out}`);
