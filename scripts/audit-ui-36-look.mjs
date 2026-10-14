// UI audit 36: the Layers panel's eye and lock words and a taken rename, then
// the History panel's step names, at 1366 x 768, 1024 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-36-look.mjs http://127.0.0.1:5936 docs/ui/audit-ui/round-36 [width height [prefix]]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", prefix = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-36-look.mjs <base url> <out dir> [width height [prefix]]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${outDir}/${prefix}${name}-${width}.png` });
const facts = { width, errors };
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const toast = () => page.evaluate(() => document.querySelector(".toast")?.textContent ?? null);

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);
await page.click("[data-open-path*='School/School.plt']");
await page.waitForSelector("[data-desk='sheet']");
await wait(1000);

const openLayers = async () => {
  if (phone) await page.click('[data-phone-stop="layers"]'); else await page.click('[data-left-panel="layers"]');
  await wait(600);
};
await openLayers();
const row = (name) => page.locator(".layer-row", { hasText: name }).first();

// The eye and the lock, both ways: what each press says.
const cams = row("Cameras");
facts.presses = [];
for (const [what, sel] of [["hide", "[data-layer-hide]"], ["show", "[data-layer-hide]"], ["lock", "[data-layer-lock]"], ["unlock", "[data-layer-lock]"]]) {
  if (!phone) await cams.hover();
  await cams.locator(sel).click();
  await wait(500);
  facts.presses.push({ what, toast: await toast() });
  if (what === "hide") await shot("a-layers-hide");
  if (what === "unlock") await shot("a-layers-unlock");
}

// A taken name: a new Layer opens its name; type "cameras" and press Enter.
await page.locator("[data-layer-add]:visible").first().click();
await wait(700);
if (!(await page.locator(".layer-name-edit").count())) await page.locator(".layer-row .layer-name").first().dblclick();
await wait(300);
await page.fill(".layer-name-edit", "cameras");
await page.keyboard.press("Enter");
await wait(600);
facts.taken = {
  fieldOpen: await page.locator(".layer-name-edit").count(),
  why: await page.evaluate(() => document.querySelector(".layer-name-why")?.textContent ?? null),
  toast: await toast(),
  sideways: await sideways(),
};
await shot("b-layers-taken");
// Typing on clears the reason; Enter then keeps the new name.
if (await page.locator(".layer-name-edit").count()) {
  await page.keyboard.type(" 2");
  await wait(300);
  facts.takenTyped = { why: await page.locator(".layer-name-why").count() };
  await page.keyboard.press("Enter");
  await wait(500);
}
facts.rows = (await page.locator(".layer-row .layer-name").allInnerTexts()).slice(0, 3);

// More steps for History: a color, Move down, Don't print, Isolate, Unisolate, Delete.
const fresh = page.locator(".layer-row").first();
const menu = async (button, item) => {
  if (!phone) await fresh.hover();
  await fresh.locator(button).click();
  await wait(400);
  const pick = item ? page.locator("[role='menu']:visible [role='menuitem'], [role='menu']:visible button", { hasText: item }).first() : page.locator("[role='menu']:visible button").nth(2);
  await pick.click({ timeout: 2000 }).catch(() => facts.missed = [...(facts.missed ?? []), item ?? "color"]);
  await wait(500);
};
await menu("[data-layer-color]");
await menu("[data-layer-more]", "Move down");
const moved = page.locator(".layer-row").nth(1);
if (!phone) await moved.hover();
await moved.locator("[data-layer-print]").click();
await wait(500);
facts.printToast = await toast();

// History: what each step is called.
if (phone) {
  await page.keyboard.press("Escape").catch(() => {});
  await page.click('[data-phone-stop="file"]');
  await wait(500);
  await page.click('[data-show-pane="history"]');
} else {
  await page.click('[data-left-panel="history"]');
}
await wait(700);
facts.history = await page.locator(".hl-row").allInnerTexts().catch(() => []);
facts.historySideways = await sideways();
await shot("c-history");
if (!phone) {
  await page.locator(".hl-label", { hasText: "Rename" }).first().hover().catch(() => {});
  await wait(1000);
  facts.cutStepTip = await page.evaluate(() => document.querySelector(".tooltip:not([hidden])")?.textContent ?? null);
  await shot("c-history-cut-tip");
  await page.locator(".strip-btn[data-history='undo'], [data-history='undo']").first().hover();
  await wait(1000);
  facts.undoTip = await page.evaluate(() => document.querySelector(".tooltip")?.textContent ?? null);
  await shot("c-undo-tip");
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
