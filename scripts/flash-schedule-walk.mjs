// Flash hunt in the schedule grid (Excel's feel) on the site's Sample School: every
// gesture with every painted frame saved, so a flash, jump, scroll reset or full
// repaint shows. Then: python3 scripts/flash-frames.py <out dir>
//   node scripts/flash-schedule-walk.mjs http://localhost:8123 <out dir> [schedule kind]
import { chromium } from "playwright";
import { flashProbe } from "./lib/flash-probe.mjs";

const [base = "http://localhost:8123", out = "flash-schedule", kind = "camera"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await wait(1500);
const probe = await flashProbe(page, out);
const step = async (label, fn) => {
  await probe.start();
  await fn();
  console.log(JSON.stringify(await probe.stop(label)));
};
const G = "[data-schedule-grid]";
const cell = (x, y) => page.locator(`${G} tbody td[data-x="${x}"][data-y="${y}"]`);
const mid = async (x, y) => { const b = await cell(x, y).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };

await page.click('[data-left-panel="schedules"]'); await wait(500);
console.log("kinds", JSON.stringify(await page.$$eval("[data-open-schedule]", (a) => a.map((e) => e.dataset.openSchedule))));
await step("01-open-grid", async () => { await page.click(`[data-open-schedule="${kind}"]`); await page.waitForSelector(`${G} tbody td[data-x]`); await wait(800); });
console.log("columns", JSON.stringify(await page.evaluate((G) => [...document.querySelectorAll(`${G} thead td[data-x]`)].map((td, i) => `${td.textContent.trim()}${document.querySelector(`${G} tbody tr:first-child td[data-x="${i}"]`)?.classList.contains("readonly") ? "(ro)" : ""}`), G)));
const X = process.env.COL ?? await page.evaluate((G) => [...document.querySelectorAll(`${G} tbody tr:first-child td[data-x]`)].find((td) => Number(td.dataset.x) > 0 && !td.classList.contains("readonly") && td.offsetWidth > 20)?.dataset.x, G);
const x = Number(X ?? 1);
console.log("white column", x);
await step("02-click-cell", async () => { await cell(x, 1).click(); await wait(300); });
await step("03-type-replace-enter", async () => { await page.keyboard.type("Rm7"); await wait(150); await page.keyboard.press("Enter"); await wait(600); });
await step("04-f2-esc", async () => { await page.keyboard.press("F2"); await wait(200); await page.keyboard.type("x"); await page.keyboard.press("Escape"); await wait(400); });
await step("05-arrows-shift", async () => { await page.keyboard.press("ArrowUp"); await wait(100); await page.keyboard.press("Shift+ArrowDown"); await page.keyboard.press("Shift+ArrowDown"); await page.keyboard.press("Shift+ArrowRight"); await wait(300); });
await step("06-fill-handle", async () => {
  await cell(x, 1).click(); await wait(200);
  const c = await page.evaluate((G) => { const e = document.querySelector(`${G} .jss_corner`); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, G);
  const to = await mid(x, 4);
  await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 10 }); await wait(100); await page.mouse.up(); await wait(800);
});
await step("07-undo-redo", async () => { await page.keyboard.press("Control+z"); await wait(500); await page.keyboard.press("Control+Shift+z"); await wait(500); await page.keyboard.press("Control+z"); await wait(500); });
await step("08-drag-range", async () => { const a = await mid(x, 1); const b = await mid(x + 1, 3); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up(); await wait(300); });
await step("09-border-move", async () => {
  await cell(x, 1).click(); await wait(150);
  const t = await mid(x, 1); const d = await mid(x, 5);
  await page.mouse.move(t.b.x + 2, t.y); await wait(80); await page.mouse.down();
  await page.mouse.move(d.b.x + 2, d.y, { steps: 8 }); await wait(100); await page.mouse.up(); await wait(800);
  if (await page.locator("[data-grid-replace]").count()) { await page.keyboard.press("Enter"); await wait(700); }
});
await step("10-undo-move", async () => { await page.keyboard.press("Control+z"); await wait(700); });
await step("11-delete-key", async () => { await cell(x, 2).click(); await page.keyboard.press("Delete"); await wait(600); await page.keyboard.press("Control+z"); await wait(600); });
await step("12-context-menu", async () => { const p = await mid(x, 2); await page.mouse.click(p.x, p.y, { button: "right" }); await wait(500); });
const items = await page.$$eval(".sc-menu button, .sc-menu [role=menuitem]", (a) => a.filter((e) => e.offsetParent).map((e) => e.textContent.trim()).filter(Boolean));
console.log("menu", JSON.stringify(items));
const insert = items.find((t) => /insert|add|row above|row below|new row/i.test(t));
if (insert) await step("13-insert-row", async () => { await page.locator(".sc-menu button, .sc-menu [role=menuitem]").filter({ hasText: insert }).first().click(); await wait(800); });
else await page.keyboard.press("Escape");
await step("14-undo-insert", async () => { await page.keyboard.press("Control+z"); await wait(800); });
await step("15-scroll-grid", async () => { const p = await mid(x, 3); await page.mouse.move(p.x, p.y); for (let i = 0; i < 6; i += 1) { await page.mouse.wheel(0, 120); await wait(50); } await wait(500); });
await step("16-edit-after-scroll", async () => { const rows = await page.$$eval(`${G} tbody tr`, (a) => a.length); const y = Math.min(rows - 2, 12); await cell(x, y).click(); await page.keyboard.type("Z9"); await page.keyboard.press("Enter"); await wait(800); });
await step("17-col-resize", async () => {
  const h = await page.locator(`${G} thead td[data-x="${x}"]`).boundingBox();
  await page.mouse.move(h.x + h.width - 1, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(h.x + h.width + 40, h.y + h.height / 2, { steps: 8 }); await page.mouse.up(); await wait(600);
});
await step("18-click-outside", async () => { await page.mouse.click(700, 120); await wait(500); });
console.log("errors", JSON.stringify(errors));
await browser.close();
