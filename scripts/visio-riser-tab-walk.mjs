// Visio's Tab and Shift+Tab on a riser: the pick moves from group to group, round the end.
//   node scripts/visio-riser-tab-walk.mjs [base]  (site served on :8811)
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:8811";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project");
await page.waitForTimeout(1500);
await page.click('[data-sheet-tab="C1"]');
await page.waitForSelector("svg.riser-sheet [data-riser-group]");
await page.waitForTimeout(800);
const keys = await page.$$eval("svg.riser-sheet [data-riser-group]", (els) => [...new Set(els.map((e) => e.getAttribute("data-riser-group")))]);
const said = () => page.evaluate(() => [document.querySelector(".selection-bar, [data-selection-bar]")?.textContent.replace(/\s+/g, " ").trim().slice(0, 60) ?? "", [...document.querySelectorAll(".region-right-rail .pp-kind")].map((el) => el.textContent.trim()).join(" / ")].join(" | "));
const first = page.locator(`svg.riser-sheet [data-riser-group="${keys[0]}"]`).first();
const box = await first.boundingBox();
await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
await page.waitForTimeout(400);
const rows = [["click first", await said()]];
for (const key of ["Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]) {
  await page.keyboard.press(key);
  await page.waitForTimeout(350);
  rows.push([key, await said()]);
}
for (const [label, s] of rows) console.log(`${label.padEnd(12)} ${s}`);
// Tab, Tab, back, back lands where it began; one more back wraps to the last group.
const ok = rows[1][1] !== rows[0][1] && rows[2][1] !== rows[1][1] && rows[3][1] === rows[1][1] && rows[4][1] === rows[0][1] && rows[5][1] !== rows[0][1] && rows.every(([, s]) => s.trim() !== "|");
console.log(`${keys.length} groups; ${ok ? "PASS" : "FAIL"}${errors.length ? `; errors: ${errors.join(" | ")}` : ""}`);
await browser.close();
process.exit(ok && !errors.length ? 0 : 1);
