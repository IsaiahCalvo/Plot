// UI audit 32: the Section list in a Sheet's menu and in Add a Sheet, then the
// docked schedules (Patching first, its Excel button, a picked row, the find
// line, full width), at 1366 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-32-look.mjs http://127.0.0.1:5932 docs/ui/audit-ui/round-32 [width height [only [prefix]]]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";

const [baseUrl, outDir, w = "1366", h = "768", only = "", prefix = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-32-look.mjs <base url> <out dir> [width height [only [prefix]]]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone, acceptDownloads: true });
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
const shot = (name, clip) => page.screenshot({ path: `${outDir}/${prefix}${name}-${width}.png`, ...(clip ? { clip } : {}) });
const facts = { width, errors };
const text = (sel) => page.locator(sel).first().innerText().catch(() => "");
const want = (part) => !only || only.split(",").includes(part);
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
// A closed select's list never shows in a screenshot: open it as a list box.
const asList = (sel) =>
  page.evaluate((s) => {
    const node = document.querySelector(s);
    if (!node) return [];
    node.setAttribute("size", "12");
    node.style.height = "auto";
    return [...node.options].map((o) => o.textContent);
  }, sel);
const around = async (sel, pad = 8) => {
  const b = await page.locator(sel).first().boundingBox();
  return b ? { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: Math.min(width - Math.max(0, b.x - pad), b.width + pad * 2), height: b.height + pad * 2 } : undefined;
};

if (want("sections")) {
  if (!phone) {
    const plan = await page.locator('[data-sheet-tab="B2"]').first().boundingBox();
    await page.mouse.click(plan.x + plan.width / 2, plan.y + plan.height / 2, { button: "right" });
    await wait(400);
    facts.menuSections = await asList(".sheet-menu [data-sheet-section]");
    await wait(200);
    await shot("a1-menu-sections", await around(".sheet-menu"));
    await page.keyboard.press("Escape");
    await wait(200);
    await page.locator("[data-sheet-tab-rail] .tab-add").first().click();
    await wait(400);
    facts.addSections = await asList("[data-add-sheet-card] [data-add-section]");
    await wait(200);
    await shot("a2-add-sections", await around("[data-add-sheet-card]"));
    await page.keyboard.press("Escape");
    await wait(200);
  } else {
    await page.locator('[data-phone-stop="sheets"]:visible').last().click();
    await wait(600);
    await page.locator("[data-sheet-more]:visible").nth(1).click();
    await wait(500);
    facts.phoneSections = await page.locator(".sheet-menu [data-sheet-section] option").allInnerTexts();
    facts.phoneSelected = await page.locator(".sheet-menu [data-sheet-section]").evaluate((n) => n.selectedOptions[0]?.textContent);
    await shot("a3-phone-menu");
    facts.sidewaysMenu = await sideways();
    await page.keyboard.press("Escape");
    await wait(300);
    await reloadApp(page);
    await page.click("[data-open-path]").catch(() => {});
    await page.waitForSelector("[data-desk='sheet']");
    await wait(600);
  }
}

if (want("dock")) {
  facts.dock = {};
  for (const kind of phone ? ["patching"] : ["patching", "camera", "door"]) {
    await openSchedule(page, kind);
    await wait(500);
    facts.dock[kind] = {
      head: (await text(".schedule-card .sc-head, .schedule-card header, .schedule-card")).slice(0, 400),
      columns: await page.locator("[data-schedule-grid] thead td").allInnerTexts(),
      rows: await page.locator("[data-schedule-grid] tbody tr").count(),
      cut: await page.evaluate(() => [...document.querySelectorAll("[data-schedule-grid] thead td")].filter((td) => td.scrollWidth > td.clientWidth + 1).map((td) => td.textContent.trim())),
      sideways: await sideways(),
    };
    await shot(`b-${kind}-docked`);
    if (kind === "patching") {
      // Scroll the wide grid all the way right: which columns stay put?
      facts.dock.scrolled = await page.evaluate(() => {
        const box = [...document.querySelectorAll(".schedule-dock *")].find((n) => n.scrollWidth > n.clientWidth + 40 && getComputedStyle(n).overflowX !== "visible");
        if (!box) return null;
        box.scrollLeft = box.scrollWidth;
        const row = document.querySelector("[data-schedule-grid] tbody tr");
        const left = box.getBoundingClientRect().left;
        return [...row.children].filter((td) => { const r = td.getBoundingClientRect(); return r.left >= left - 1 && r.left < left + 260; }).map((td) => `${td.dataset.x ?? "#"}:${td.textContent.trim()}:${getComputedStyle(td).fontWeight}`);
      });
      await wait(300);
      await shot("b-patching-scrolled");
      await page.evaluate(() => document.querySelectorAll(".schedule-dock *").forEach((n) => { n.scrollLeft = 0; }));
      const more = page.locator(".schedule-card .sc-more > summary").first();
      if (await more.isVisible().catch(() => false)) {
        await more.click();
        await wait(400);
        facts.dock.more = (await text(".schedule-card .sc-menu")).slice(0, 500);
        await shot("b-patching-more");
        await page.keyboard.press("Escape");
        await wait(200);
      }
      const buttons = await page.locator(".schedule-card button:visible, .schedule-card a:visible").evaluateAll((ns) => ns.map((n) => `${n.textContent.trim() || ""} [${n.getAttribute("aria-label") || n.title || ""}]`));
      facts.dock.patchingButtons = buttons;
      const cell = page.locator("[data-schedule-grid] tbody tr:nth-child(2) td[data-x='2']").first();
      if (await cell.count()) {
        await cell.click();
        await wait(500);
        await shot("b-patching-row-picked");
      }
      const exportButton = page.locator(".schedule-card button:has-text('Export .xlsx')").first();
      if (await exportButton.isVisible().catch(() => false)) {
        const got = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
        await exportButton.click();
        const file = await got;
        await wait(500);
        facts.dock.exported = { file: file?.suggestedFilename() ?? null, said: await text(".toast, [role=status]") };
        await shot("b-patching-exported");
      }
      const opener = page.locator(".schedule-card [data-open-find]").first();
      if (await opener.isVisible().catch(() => false)) {
        await opener.click();
        await wait(400);
        await page.keyboard.type("zzz");
        await wait(500);
        facts.dock.findNothing = (await text("[role=dialog]:visible, .find-panel, .popover:visible")).slice(0, 400);
        await shot("b-patching-find-nothing");
        await page.keyboard.press("Escape");
        await wait(300);
      }
      const wide = page.locator(".schedule-card [data-schedule-wide]").first();
      if (!phone && (await wide.isVisible().catch(() => false))) {
        await wide.click();
        await wait(400);
        await shot("b-patching-wide");
        await wide.click();
        await wait(300);
      }
    }
  }
  if (await page.locator("[data-close-schedule]").isVisible().catch(() => false)) await page.click("[data-close-schedule]");
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
