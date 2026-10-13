// UI audit 24: the Legend's Abbreviations and Legend symbols rows (round 23's
// Left item 3). A press on a row no longer hides a company code or deletes one
// you added: each row has an eye, and your own codes an x, as a Layer has.
// Checks, on the Sample School's Legend (A02) at 1366 x 768 and 390 x 844:
// a click on a row's words changes nothing; Tab reaches the eye; the eye hides
// and shows; the x removes only your code; and takes the pictures.
// Point it at a dev server whose jobs root holds scripts/audit-ui-19-job.ts's School:
//   node scripts/audit-ui-24-front-rows-look.mjs http://127.0.0.1:5974 docs/ui/audit-ui/round-24
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { gotoApp } from "./lib/app-boot.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-24-front-rows-look.mjs <base url> <out dir>");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const facts = {};
// The School afresh, so a run never starts from the last one's hidden rows.
const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/audit-ui-19-job.ts", jobsRoot], { stdio: "ignore" });
const errors = [];
const ABBR = '[data-rail-window-pop="front-abbr"] .rw-window';
const LEGEND = '[data-rail-window-pop="front-legend"] .rw-window';
const rows = (page, root, cls) => page.evaluate(([r, c]) => [...document.querySelectorAll(`${r} .fp-row${c}`)].map((row) => row.textContent.trim()), [root, cls]);

async function open(width, height, touch) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await gotoApp(page, baseUrl);
  await page.evaluate(() => sessionStorage.clear());
  await page.locator('[data-open-path*="School"]').first().click();
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('[data-sheet-tab="A2"]')?.click());
  await page.waitForTimeout(900);
  return { context, page };
}

async function window(page, key, root) {
  await page.evaluate((k) => document.querySelector(`[data-rail-window="${k}"]`)?.click(), key);
  await page.waitForSelector(root, { timeout: 5000 });
  await page.waitForTimeout(300);
}

// Desktop.
{
  const { context, page } = await open(1366, 768, false);
  await window(page, "front-abbr", ABBR);
  await page.fill(`${ABBR} [data-pp-edit="front-abbr-code"]`, "EOL");
  await page.fill(`${ABBR} [data-pp-edit="front-abbr-meaning"]`, "End of Line Resistor");
  await page.keyboard.press("Enter");
  await page.waitForFunction((r) => [...document.querySelectorAll(`${r} .fp-row`)].some((row) => row.textContent.includes("EOL")), ABBR, { timeout: 5000 });
  const before = await rows(page, ABBR, "");
  // A click on the words of a company code, then of your own: nothing changes.
  await page.locator(`${ABBR} .fp-row`, { hasText: "ACP" }).locator("span").first().click();
  await page.locator(`${ABBR} .fp-row`, { hasText: "EOL" }).locator("span").first().click();
  await page.waitForTimeout(700);
  facts.wordsClickChangesNothing = JSON.stringify(await rows(page, ABBR, "")) === JSON.stringify(before);
  // Tab from the first row's start reaches its eye, and the eye shows while focused.
  await page.locator(`${ABBR} .fp-row`).first().hover();
  await page.mouse.move(5, 5);
  await page.evaluate((r) => document.querySelector(`${r} .rw-close, ${r} button`)?.focus(), ABBR);
  let reached = null;
  for (let i = 0; i < 6 && !reached; i += 1) {
    await page.keyboard.press("Tab");
    reached = await page.evaluate(() => {
      const el = document.activeElement;
      return el?.matches("[data-front-abbr-hide]") ? { label: el.getAttribute("aria-label"), opacity: getComputedStyle(el).opacity } : null;
    });
  }
  facts.tabReachesEye = reached;
  await page.evaluate(() => document.activeElement?.blur());
  await page.locator(`${ABBR} .fp-row`, { hasText: "EOL" }).hover();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${outDir}/d04-abbreviations-hover-1366.png` });
  facts.abbrButtons = await page.evaluate((r) => [...document.querySelectorAll(`${r} .fp-toggle`)].slice(0, 3).map((b) => { const x = b.getBoundingClientRect(); return { w: x.width, h: x.height, label: b.getAttribute("aria-label") }; }), ABBR);
  // The eye hides ACP; the x removes EOL.
  await page.locator(`${ABBR} [data-front-abbr-hide="ACP"]`).click();
  await page.waitForSelector(`${ABBR} [data-front-abbr-show="ACP"][aria-pressed="true"]`, { timeout: 4000 }).catch(() => {});
  await page.locator(`${ABBR} [data-front-abbr-remove="EOL"]`).click();
  await page.waitForTimeout(800);
  const after = await rows(page, ABBR, "");
  facts.eyeHidesAcp = after.some((t) => t.startsWith("ACP") && t.includes("Hidden"));
  facts.xRemovesEol = !after.some((t) => t.includes("EOL"));
  facts.companyCodesHaveNoX = await page.locator(`${ABBR} [data-front-abbr-remove]`).count();
  await page.screenshot({ path: `${outDir}/d05-abbreviations-acp-hidden-1366.png` });
  await page.locator(`${ABBR} [data-front-abbr-show="ACP"]`).click();
  await page.waitForTimeout(600);
  await page.keyboard.press("Escape");
  // Legend symbols: the words do nothing, the eye hides the row.
  await window(page, "front-legend", LEGEND);
  const legendBefore = await rows(page, LEGEND, ".fp-item");
  await page.locator(`${LEGEND} .fp-item`).first().locator("span").first().click();
  await page.waitForTimeout(600);
  facts.legendWordsClickChangesNothing = JSON.stringify(await rows(page, LEGEND, ".fp-item")) === JSON.stringify(legendBefore);
  await page.locator(`${LEGEND} .fp-item`).nth(1).hover();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${outDir}/d06-legend-rows-hover-1366.png` });
  await page.locator(`${LEGEND} .fp-item [data-front-legend][aria-pressed="false"]`).first().click();
  await page.waitForTimeout(700);
  facts.legendEyeHides = await page.locator(`${LEGEND} .fp-item.is-hidden [data-front-legend][aria-pressed="true"]`).count();
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(700);
  await context.close();
}

// Phone width: the windows fit, and the buttons show without a hover.
{
  const { context, page } = await open(390, 844, true);
  // The phone's Layers stop, then its Properties tab, holds the rail.
  await page.locator('[data-phone-stop="layers"]').first().tap();
  await page.waitForTimeout(400);
  await page.locator('[data-phone-pane="props"]:visible').first().tap().catch(() => {});
  await page.waitForTimeout(400);
  await page.locator('[data-rail-window="front-abbr"]:visible').first().tap();
  await page.waitForSelector(ABBR, { timeout: 5000 });
  await page.waitForTimeout(300);
  facts.phone = await page.evaluate((r) => {
    const box = document.querySelector(r).getBoundingClientRect();
    const eye = document.querySelector(`${r} .fp-toggle`);
    return { left: box.left, right: box.right, sideways: document.documentElement.scrollWidth > window.innerWidth, eyeOpacity: eye ? getComputedStyle(eye).opacity : null, eyeSize: eye ? eye.getBoundingClientRect().width : null };
  }, ABBR);
  await page.screenshot({ path: `${outDir}/d07-abbreviations-phone-390.png` });
  await context.close();
}

const pass = facts.wordsClickChangesNothing && facts.tabReachesEye?.opacity === "1" && facts.eyeHidesAcp && facts.xRemovesEol && facts.companyCodesHaveNoX === 0 && facts.legendWordsClickChangesNothing && facts.legendEyeHides > 0 && facts.phone?.eyeOpacity === "1" && !facts.phone?.sideways && errors.length === 0;
console.log(JSON.stringify({ pass, ...facts, errors }, null, 1));
await browser.close();
if (!pass) process.exitCode = 1;
