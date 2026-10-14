// UI audit 33: the Selecting bar over a docked schedule's picked row, then
// the Project settings window (Name, Symbols and tags, Paper, Cable lengths),
// at 1366 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-33-look.mjs http://127.0.0.1:5933 docs/ui/audit-ui/round-33 [width height [only [prefix]]]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";

const [baseUrl, outDir, w = "1366", h = "768", only = "", prefix = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-33-look.mjs <base url> <out dir> [width height [only [prefix]]]");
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
const shot = (name, clip) => page.screenshot({ path: `${outDir}/${prefix}${name}-${width}.png`, ...(clip ? { clip } : {}) });
const facts = { width, errors };
const want = (part) => !only || only.split(",").includes(part);
const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const boxOf = (sel) => page.evaluate((s) => {
  const n = document.querySelector(s);
  if (!n || n.hidden) return null;
  const r = n.getBoundingClientRect();
  return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) };
}, sel);
// Which cells with words the bar sits over.
const covered = () => page.evaluate(() => {
  const bar = document.querySelector("[data-selection-bar]");
  if (!bar || bar.hidden) return [];
  const b = bar.getBoundingClientRect();
  // Only words you could see without the bar: not a closed menu's, not a row scrolled under the header.
  bar.style.visibility = "hidden";
  const seen = (n, r) => {
    const x = Math.min(Math.max((r.left + r.right) / 2, b.left + 1), b.right - 1);
    const y = Math.min(Math.max((r.top + r.bottom) / 2, b.top + 1), b.bottom - 1);
    const top = document.elementFromPoint(x, y);
    return Boolean(top && (n.contains(top) || top.contains(n)));
  };
  const out = [...document.querySelectorAll("[data-schedule-grid] td, .schedule-card > *, .sc-head *")]
    .filter((n) => n.children.length === 0 && n.textContent.trim() && n.checkVisibility())
    .filter((n) => { const r = n.getBoundingClientRect(); return r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom && seen(n, r); })
    .map((n) => n.textContent.trim());
  bar.style.visibility = "";
  return out;
});

// Scrolled down, does each header still sit at the grid's top (and over the rows)?
const headsInView = () => page.evaluate(() => {
  const wrap = document.querySelector("[data-schedule-grid-wrap]");
  const top = wrap.getBoundingClientRect().top;
  return [...document.querySelectorAll("[data-schedule-grid] thead td[data-x]")].slice(0, 3).map((td) => `${td.textContent.trim()}@${Math.round(td.getBoundingClientRect().top - top)}`);
});
const scrollGrid = (down, right) => page.evaluate(([d, r]) => {
  const wrap = document.querySelector("[data-schedule-grid-wrap]");
  for (const n of [wrap, ...wrap.querySelectorAll("*")]) {
    if (d && n.scrollHeight > n.clientHeight + 40) n.scrollTop = n.scrollHeight;
    if (r && n.scrollWidth > n.clientWidth + 40) n.scrollLeft = n.scrollWidth;
  }
}, [down, right]);

if (want("bar") && phone) {
  await openSchedule(page, "patching");
  await wait(500);
  await scrollGrid(true, true);
  await wait(400);
  facts.phoneScrolled = { heads: await headsInView(), sideways: await sideways() };
  await shot("a-patching-scrolled");
}

if (want("bar") && !phone) {
  await openSchedule(page, "patching");
  await wait(500);
  for (const row of [2, 1]) {
    await page.locator(`[data-schedule-grid] tbody tr:nth-child(${row}) td[data-x='2']`).first().click();
    await wait(500);
    facts[`barRow${row}`] = { bar: await boxOf("[data-selection-bar]"), spot: await page.evaluate(() => document.querySelector("[data-selection-bar]")?.dataset.selBarSpot ?? "rows"), covers: await covered() };
    await shot(`a-bar-row${row}`);
  }
  // Scroll the picked row away: the bar still names it.
  await page.evaluate(() => { const wrap = document.querySelector("[data-schedule-grid-wrap]"); const box = [wrap, ...wrap.querySelectorAll("*")].find((n) => n.scrollHeight > n.clientHeight + 40); if (box) box.scrollTop = box.scrollHeight; });
  await wait(500);
  facts.barScrolled = { bar: await boxOf("[data-selection-bar]"), covers: await covered(), heads: await headsInView() };
  await shot("a-bar-scrolled");
  await page.evaluate(() => document.querySelectorAll("[data-schedule-grid-wrap], [data-schedule-grid-wrap] *").forEach((n) => { n.scrollTop = 0; }));
  // Full width, then the camera grid.
  // A narrow card folds Full width into More.
  const wide = page.locator(".schedule-card [data-schedule-wide]").first();
  if (await wide.isVisible()) {
    await wide.click();
    await wait(400);
    await page.locator("[data-schedule-grid] tbody tr:nth-child(3) td[data-x='2']").first().click();
    await wait(400);
    facts.barWide = { bar: await boxOf("[data-selection-bar]"), covers: await covered() };
    await shot("a-bar-wide");
    await wide.click({ timeout: 3000 }).catch(() => page.keyboard.press("Escape"));
    await wait(300);
  }
  await openSchedule(page, "camera");
  await wait(500);
  await page.locator("[data-schedule-grid] tbody tr:nth-child(4) td[data-x='2']").first().click();
  await wait(400);
  facts.barCamera = { bar: await boxOf("[data-selection-bar]"), covers: await covered() };
  await shot("a-bar-camera");
  await page.click("[data-close-schedule]");
  await wait(300);
}

if (want("project")) {
  await page.evaluate(() => document.querySelector('[data-rail-window="project"]')?.click());
  await wait(600);
  const pop = '[data-rail-window-pop="project"]';
  facts.project = {
    shown: await page.locator(pop).isVisible(),
    text: (await page.locator(`${pop} .rw-window`).innerText().catch(() => "")).slice(0, 1500),
    window: await boxOf(`${pop} .rw-window`),
    sideways: await sideways(),
    labels: await page.locator(`${pop} [aria-label], ${pop} [title]`).evaluateAll((ns) => ns.map((n) => n.getAttribute("aria-label") || n.getAttribute("title"))),
  };
  await shot("b-project");
  await page.evaluate((p) => { const body = document.querySelector(`${p} .rw-body`); if (body) body.scrollTop = body.scrollHeight; }, pop);
  await wait(300);
  await shot("b-project-end");
  // Bad values: an empty name, a zero symbol size, a huge tag.
  // A phone has no right rail, so no Project window: nothing to type into.
  for (const [edit, value] of facts.project.shown ? [["project-symbol", "0"], ["project-tag", "400"], ["project-name", ""]] : []) {
    const field = page.locator(`${pop} [data-pp-edit="${edit}"], ${pop} [data-edit="${edit}"]`).first();
    if (!(await field.count())) { facts[`bad-${edit}`] = "no field"; continue; }
    await field.fill(value);
    await field.press("Enter");
    await wait(600);
    facts[`bad-${edit}`] = { value: await field.inputValue().catch(() => null), said: await page.locator(".toast, [role=status], [role=alert], .field-error").allInnerTexts() };
    await shot(`b-project-bad-${edit}`);
  }
  await page.keyboard.press("Escape");
  await wait(300);
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
