// UI audit 34: the Selecting bar over a split view pane's table, then the job
// desk and the Open dialog, at 1366 x 768, 1024 x 768 and 390 x 844.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder holding
// the Sample School (scripts/audit-ui-19-job.ts):
//   node scripts/audit-ui-34-look.mjs http://127.0.0.1:5934 docs/ui/audit-ui/round-34 [width height [only [prefix]]]
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";

const [baseUrl, outDir, w = "1366", h = "768", only = "", prefix = ""] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-34-look.mjs <base url> <out dir> [width height [only [prefix]]]");
const width = Number(w);
const phone = width < 600;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width, height: Number(h) }, hasTouch: phone, isMobile: phone });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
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
// Which words you could see without the bar it sits over.
const covered = () => page.evaluate(() => {
  const bar = document.querySelector("[data-selection-bar]");
  if (!bar || bar.hidden) return [];
  const b = bar.getBoundingClientRect();
  bar.style.visibility = "hidden";
  const seen = (n, r) => {
    const x = Math.min(Math.max((r.left + r.right) / 2, b.left + 1), b.right - 1);
    const y = Math.min(Math.max((r.top + r.bottom) / 2, b.top + 1), b.bottom - 1);
    const top = document.elementFromPoint(x, y);
    return Boolean(top && (n.contains(top) || top.contains(n)));
  };
  const out = [...document.querySelectorAll(".split-pane td, .split-head *, .schedule-card td")]
    .filter((n) => n.children.length === 0 && n.textContent.trim() && n.checkVisibility())
    .filter((n) => { const r = n.getBoundingClientRect(); return r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom && seen(n, r); })
    .map((n) => n.textContent.trim());
  bar.style.visibility = "";
  return out;
});
const barFacts = async () => ({
  bar: await boxOf("[data-selection-bar]"),
  spot: await page.evaluate(() => document.querySelector("[data-selection-bar]")?.dataset.selBarSpot ?? "rows"),
  covers: await covered(),
  head: await boxOf(".split-pane .split-head"),
});

await gotoApp(page, baseUrl);
await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
await reloadApp(page);
await wait(800);

// The job desk: the Projects page, its search and sort, the Open dialog, and New Project with bad names.
if (want("desk")) {
  facts.landing = { text: (await page.locator("[data-desk='empty']").innerText()).slice(0, 800), sideways: await sideways() };
  await shot("b-landing");
  await page.fill("[data-landing-search]", "zzz");
  await wait(400);
  facts.landingNone = await page.locator("[data-landing-results]").innerText().catch(() => "");
  await shot("b-landing-none");
  await page.fill("[data-landing-search]", "");
  await wait(300);
  await page.click("[data-empty-open]");
  await wait(500);
  facts.open = { text: await page.locator("[data-open-dialog]").innerText().catch(() => ""), box: await boxOf("[data-open-dialog] .dialog"), sideways: await sideways() };
  await shot("b-open");
  await page.click("[data-open-cancel]");
  await wait(300);
  await page.click("[data-empty-create]");
  await wait(500);
  facts.create = { text: await page.locator("[data-create-dialog]").innerText().catch(() => ""), sideways: await sideways() };
  await shot("b-create");
  for (const [folder, name] of [["", ""], ["School", "School"], ["Bad/Name", "a:b"], ["   ", "  "]]) {
    await page.fill("#job-folder", folder);
    await page.fill("#project-name", name);
    await page.click("#create");
    await wait(700);
    facts[`create-${folder || "empty"}`] = { said: await page.locator("[data-create-dialog] .field-error, .toast, [role=status]").allInnerTexts(), open: await page.locator("[data-create-dialog]").count() };
    await shot(`b-create-${(folder.trim() || "empty").replace(/\W/g, "")}`);
  }
  await page.click("[data-create-cancel]").catch(() => page.keyboard.press("Escape"));
  await wait(300);
}

// A table in a split view pane, a row picked in it.
if (want("pane") && !phone) {
  await page.click("[data-open-path]");
  await page.waitForSelector("[data-desk='sheet']");
  await wait(800);
  await openSchedule(page, "patching");
  await wait(500);
  const card = ".schedule-card";
  const direct = page.locator(`${card} [data-schedule-to-pane]`).first();
  if (!(await direct.isVisible())) await page.locator(`${card} .sc-more > summary`).click();
  await direct.click();
  await wait(1500);
  for (const row of [1, 2]) {
    await page.locator(`.split-pane tbody tr:nth-child(${row}) td[data-x='2']`).first().click();
    await wait(500);
    facts[`paneRow${row}`] = await barFacts();
    await shot(`a-pane-row${row}`);
  }
  await page.evaluate(() => { for (const n of document.querySelectorAll(".split-pane .split-body, .split-pane .split-body *")) if (n.scrollHeight > n.clientHeight + 40) n.scrollTop = n.scrollHeight; });
  await wait(500);
  facts.paneScrolled = await barFacts();
  await shot("a-pane-scrolled");
}

facts.sideways = await sideways();
console.log(JSON.stringify(facts, null, 1));
await browser.close();
