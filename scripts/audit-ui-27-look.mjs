// UI audit 27: the EDC library's Search field, then the left rail's lesser
// panes (Schedules, Links, Notes, Markups, History) and Keyboard shortcuts.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-27-look.mjs http://127.0.0.1:5927 docs/ui/audit-ui/round-27 [width height]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir, w = "1366", h = "768", only = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-27-look.mjs <base url> <out dir> [width height]");
const width = Number(w);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const phone = width < 600;
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await gotoApp(page, baseUrl);
await page.evaluate(() => sessionStorage.clear());
await reloadApp(page);
await page.click("[data-open-path]");
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(600);
const facts = { width, errors };
const shot = (name) => page.screenshot({ path: `${outDir}/${name}-${width}.png` });
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

async function pane(name) {
  const button = page.locator(`[data-left-panel="${name}"]`).first();
  if (!(await button.isVisible().catch(() => false))) return false;
  const pressed = await button.getAttribute("aria-pressed");
  if (pressed !== "true") await button.click();
  await page.waitForTimeout(300);
  return true;
}

if (!only || only === "library") {
  if (await pane("typicals")) {
    const fold = page.locator('[data-ty-fold="library"]');
    if (!(await fold.evaluate((d) => d.open))) await fold.locator("summary").click();
    await fold.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await shot("d01-library-search");
    const box = page.locator("[data-ty-lib-search]");
    await box.click();
    await page.keyboard.type("card", { delay: 40 });
    facts.cardShown = await page.locator(".ty-lib-row:not([hidden])").count();
    facts.focusKept = await page.evaluate(() => document.activeElement?.hasAttribute("data-ty-lib-search"));
    await shot("d02-library-card");
    await box.fill("");
    await page.keyboard.type("a1", { delay: 40 });
    facts.a1Shown = await page.locator(".ty-lib-row:not([hidden]) .ty-code").allTextContents();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("zzz", { delay: 40 });
    facts.none = await page.locator("[data-ty-lib-none]:not([hidden])").textContent().catch(() => null);
    await shot("d03-library-none");
    await page.keyboard.press("Escape");
    facts.afterEsc = await page.locator(".ty-lib-row:not([hidden])").count();
    facts.sideways = await sideways();
  } else facts.typicals = "no Typicals button at this width";
}

if (phone) {
  // A phone reaches Notes, Schedules and Links through the Layers drawer's tabs.
  await page.locator('[data-phone-stop="layers"]').first().click();
  await page.waitForTimeout(400);
  for (const name of ["notes", "schedules", "links"]) {
    const tab = page.locator(`[data-phone-pane="${name}"]`).first();
    if (!(await tab.isVisible().catch(() => false))) continue;
    await tab.click();
    await page.waitForTimeout(400);
    await shot(`d4-phone-${name}`);
  }
  facts.phoneSideways = await sideways();
}

if (!phone && (!only || only === "panes")) {
  for (const name of ["schedules", "links", "notes", "markups", "history"]) {
    if (await pane(name)) await shot(`d1-${name}`);
  }
  facts.panesSideways = await sideways();
  // B02 carries the site notes, so Markups has rows to filter.
  const tab = page.locator("button, [role=tab]", { hasText: /^B02$/ }).first();
  if (await tab.isVisible().catch(() => false)) {
    await tab.click();
    await page.waitForTimeout(500);
    if (await pane("markups")) {
      await shot("d2-markups-b02");
      await page.locator("[data-markup-search]").fill("text");
      await page.waitForTimeout(200);
      await shot("d3-markups-filter");
    }
  }
}
if (only === "keys") {
  await page.locator(".rail-foot [data-open-shortcuts]").first().click();
  await page.waitForTimeout(500);
  await shot("d5-shortcuts");
  const search = page.locator('[aria-modal="true"] input').first();
  if (await search.isVisible().catch(() => false)) {
    await search.fill("zzz");
    await page.waitForTimeout(200);
    await shot("d6-shortcuts-none");
  }
}
console.log(JSON.stringify(facts));
await browser.close();
