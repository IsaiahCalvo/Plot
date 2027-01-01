// Visio's Tab and Shift+Tab on a wall layout: the pick moves from box to box, round the end.
//   node scripts/visio-tab-walk.mjs [base]  (site served on :8811)
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:8811";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project");
await page.waitForTimeout(1500);
await page.click('[data-sheet-tab="G2"]');
await page.waitForSelector("svg.wall-field-sheet [data-wall-box]");
await page.waitForTimeout(600);
const keys = await page.$$eval("svg.wall-field-sheet [data-wall-box]", (els) => els.map((e) => e.getAttribute("data-wall-box")));
const picked = () => page.evaluate(() => [...document.adoptedStyleSheets].flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join(" ").match(/data-wall-box="([^"]+)"/g)?.map((m) => m.slice(15, -1)) ?? []);
const kind = () => page.$$eval(".region-right-rail .pp-kind", (els) => els.map((el) => el.textContent.trim()).join(" / "));
const box = await page.locator(`svg.wall-field-sheet [data-wall-box="${keys[0]}"]`).boundingBox();
await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
await page.waitForTimeout(300);
const rows = [["click first", await picked(), await kind()]];
for (const [label, key] of [["Tab", "Tab"], ["Tab", "Tab"], ["Shift+Tab", "Shift+Tab"], ["Shift+Tab", "Shift+Tab"], ["Shift+Tab (wraps)", "Shift+Tab"]]) {
  await page.keyboard.press(key);
  await page.waitForTimeout(250);
  rows.push([label, await picked(), await kind()]);
}
for (const [label, keysNow, k] of rows) console.log(`${label.padEnd(18)} ${keysNow.join(",").padEnd(40)} ${k}`);
const expect = [keys[0], keys[1], keys[2], keys[1], keys[0], keys[keys.length - 1]];
const ok = rows.every(([, p], i) => p.length === 1 && p[0] === expect[i]);
console.log(`${keys.length} boxes; ${ok ? "PASS" : "FAIL"}${errors.length ? `; errors: ${errors.join(" | ")}` : ""}`);
await browser.close();
process.exit(ok && !errors.length ? 0 : 1);
