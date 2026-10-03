// Bughunt 6 probe: the open Sheet's tab while the left panel widens.
//   node scripts/bughunt-6-tabs.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openStencil } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1200);

const openTab = () =>
  page.evaluate(() => {
    const strip = document.querySelector(".sheet-tabs");
    const tab = strip?.querySelector("[aria-selected='true'], .is-active, [aria-current='page']");
    if (!strip || !tab) return null;
    const s = strip.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    const scroller = tab.parentElement;
    const sc = scroller.getBoundingClientRect();
    return { tab: tab.textContent.trim(), tabL: Math.round(t.left), tabR: Math.round(t.right), viewL: Math.round(sc.left), viewR: Math.round(sc.right), stripR: Math.round(s.right), whole: t.left >= sc.left - 1 && t.right <= sc.right + 1 };
  });

// Open the last Sheet from the strip's list of every Sheet.
await page.locator(".sheet-tabs [data-sheet-list], .sheet-tabs button[aria-haspopup]").last().click().catch(() => {});
await page.waitForTimeout(300);
const items = page.locator("[role=menu] [role=menuitem], [data-sheet-list-item]");
const n = await items.count();
if (n) await items.nth(n - 1).click();
await page.waitForTimeout(600);
console.log("closed panel", JSON.stringify(await openTab()));
await openStencil(page);
await page.waitForTimeout(500);
console.log("panel 264", JSON.stringify(await openTab()));
const handle = page.locator("[data-left-resize]").first();
await handle.focus();
await page.keyboard.press("End");
await page.waitForTimeout(500);
console.log("panel End", JSON.stringify(await openTab()));
await page.screenshot({ path: path.join(outDir, "tabs-panel-wide.png"), clip: { x: 0, y: 0, width: 1440, height: 80 } });
console.log("errors", errors);
await browser.close();
