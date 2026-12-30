// BUILD-PLAN slice 8 look: on the built site (npm run site:build, serve dist-site), the Sample School at 1440 x 900.
// Drag a riser label on C01, hide a Legend row on A02; both show in the page card under "Your changes on this page";
// they survive a reload and a closet added; Reset puts back one at a time; Links lists an unused change.
//   node scripts/overrides-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, jobs, openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${w}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
const stored = async () => Object.keys((await jobs(page))[SCHOOL]?.overrides ?? {});
const card = async () => page.locator("[data-page-card] .pc-change-words").allTextContents();

async function dragLabel() {
  await openSheetTab(page, "C1");
  await page.keyboard.press("Escape");
  const label = page.locator(".riser-sheet text[data-riser-label]").first();
  const box = await label.boundingBox();
  if (!box) return say("no riser label on C01");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) await page.mouse.move(box.x + box.width / 2 - i * 6, box.y + box.height / 2 + i * 4);
  await page.mouse.up();
  await wait(900);
}

async function hideLegendRow() {
  await openSheetTab(page, "A2");
  await page.keyboard.press("Escape");
  // A shown row's eye is not pressed (UI audit 24: the eye, not the row, hides it).
  const row = page.locator('[data-front-legend][aria-pressed="false"]').first();
  if (!(await row.isVisible().catch(() => false))) return say("no shown Legend row in the panel");
  say("hiding Legend row:", await row.getAttribute("aria-label"));
  await row.click();
  await wait(900);
}

async function addCloset() {
  if (!(await page.locator("[data-cl-add]").first().isVisible().catch(() => false))) {
    await page.locator('.icon-rail [data-left-panel="closets"]').first().click().catch(() => say("no closets rail button"));
    await wait(400);
  }
  await page.locator("[data-cl-add]").first().click();
  await wait(1200);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await dragLabel();
  say("C01 card after drag:", await card());
  await shot("1-c01-moved");
  await hideLegendRow();
  say("A02 card after hide:", await card());
  say("A02 panel dots:", await page.locator(".fp-row.is-override").count(), "Use Plot's value buttons:", await page.locator(".fp-changes [data-pc-reset]").count());
  await shot("2-a02-hidden");
  say("stored:", await stored());
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "C1");
  say("C01 card after reload:", await card());
  await addCloset();
  await openSheetTab(page, "C1");
  say("C01 card after closet added:", await card());
  say("stored after closet:", await stored());
  await shot("3-c01-after-closet");
  await page.locator("[data-page-card] [data-pc-reset]").first().click();
  await wait(900);
  say("C01 card after Reset:", await card(), "stored:", await stored());
  await openSheetTab(page, "A2");
  say("A02 card:", await card());
  await page.locator("[data-page-card] [data-pc-reset]").first().click();
  await wait(900);
  say("A02 card after Reset:", await card(), "stored:", await stored());
  await shot("4-a02-reset");
  await page.keyboard.press("Control+z");
  await wait(900);
  say("after undo, stored:", await stored());
} catch (error) {
  say("walk stopped:", error.message);
  await shot("x-stopped").catch(() => {});
}
say("errors:", errors.length ? errors : "none");
await browser.close();
