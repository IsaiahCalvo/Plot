// UI audit 25: the Projects page's Search and sort pick (round 24's Left 2),
// and its rows at phone width (Left 4). Seeds five jobs saved at different
// times, one whose job folder is not the Project's name, then looks at the
// page at 1366 x 768 and 390 x 844 (touch): the default order (last saved
// first), a search, the Name order, a search with no match, and Open.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/audit-ui-25-projects-look.mjs http://127.0.0.1:5991 docs/ui/audit-ui/round-25
import { copyFileSync, mkdirSync, utimesSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { gotoApp } from "./lib/app-boot.mjs";
import { resetViewportJob } from "./lib/viewport-owns-kit.mjs";
import { measure, summary } from "./lib/audit-ui-23-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-25-projects-look.mjs <base url> <out dir>");
const source = await resetViewportJob(baseUrl);
const root = path.dirname(path.dirname(source));
const day = 24 * 3600 * 1000;
// [job folder, file name, saved this long ago]
const JOBS = [
  ["Oak Ridge Elementary", "Oak Ridge Elementary", 0.02 * day],
  ["Adelphi Mill", "Security", 14 * day],
  ["Woodland Library", "Woodland Library", 11 * day],
  ["Brick Church Fire", "Brick Church Fire", 1 * day],
];
for (const [folder, name, ago] of JOBS) {
  mkdirSync(path.join(root, folder), { recursive: true });
  const file = path.join(root, folder, `${name}.plt`);
  copyFileSync(source, file);
  const at = new Date(Date.now() - ago);
  utimesSync(file, at, at);
}
const old = new Date(Date.now() - 40 * day);
utimesSync(source, old, old);

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const facts = {};
const errors = [];
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const names = (page, scope = "[data-landing-results]") => page.$$eval(`${scope} .landing-row-title`, (els) => els.map((el) => el.textContent.trim()));
const seconds = (page) => page.$$eval("[data-landing-results] .landing-row", (rows) => rows.map((row) => {
  const shown = (sel) => { const el = row.querySelector(sel); return el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0; };
  return { job: shown(".landing-row-job"), when: shown(".landing-row-when"), go: shown(".landing-row-go") && getComputedStyle(row.querySelector(".landing-row-go")).visibility === "visible", text: row.querySelector(".landing-row-meta").innerText.replace(/\s+/g, " ").trim() };
}));

for (const [w, h, touch, tag] of [[1366, 768, false, "1366"], [390, 844, true, "390"]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await gotoApp(page, baseUrl);
  await page.waitForTimeout(500);
  const shot = (name) => page.screenshot({ path: `${outDir}/${name}-${tag}.png` });
  const f = (facts[tag] = { sideways: await sideways(page) });
  f.lastSaved = await names(page);
  f.rows = await seconds(page);
  f.head = summary(`head-${tag}`, await measure(page, ".landing-head"));
  await shot("d20-projects-last-saved");
  await page.click("[data-landing-search]");
  await page.keyboard.type("oak", { delay: 40 });
  f.searchOak = await names(page);
  f.searchKeepsFocus = await page.evaluate(() => document.activeElement?.matches("[data-landing-search]") ?? false);
  await shot("d21-projects-search");
  await page.fill("[data-landing-search]", "zzz");
  f.noMatch = await page.locator("[data-landing-results] .landing-empty-title").textContent();
  await shot("d22-projects-no-match");
  await page.fill("[data-landing-search]", "");
  await page.selectOption("[data-landing-sort]", "name");
  f.byName = await names(page);
  await shot("d23-projects-by-name");
  await page.click("[data-empty-open]");
  await page.waitForSelector("[data-open-dialog]");
  await page.waitForTimeout(500);
  f.openOrder = await names(page, "[data-open-dialog]");
  f.openSideways = await sideways(page);
  await shot("d24-open-by-name");
  await page.keyboard.press("Escape");
  // A press on a found row opens it.
  await page.fill("[data-landing-search]", "adelphi");
  await page.click("[data-landing-results] [data-open-path]");
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20000 }).catch(() => {});
  f.openedFound = await page.evaluate(() => Boolean(document.querySelector("[data-desk='sheet']")));
  await context.close();
}
console.log(JSON.stringify({ facts, errors }, null, 1));
await browser.close();
