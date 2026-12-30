// Flash hunt on wall layouts (G02) and typicals (L01 and the terminal editor) of the
// site's Sample School: every gesture with every painted frame saved, so a flash,
// jump or full repaint shows. Then: python3 scripts/flash-frames.py <out dir>
//   node scripts/flash-wall-walk.mjs http://localhost:8123 <out dir>
import { chromium } from "playwright";
import { flashProbe } from "./lib/flash-probe.mjs";

const [base = "http://localhost:8123", out = "flash-wall"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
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
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const BOX = 'svg.wall-field-sheet [data-wall-box="closet-mdf/acp:LPS-1-01"]';

await step("01-open-G02", async () => { await page.click('[data-sheet-tab="G2"]'); await wait(1200); });
await step("02-click-box", async () => { const p = await mid(BOX); await page.mouse.click(p.x, p.y); await wait(400); });
await step("03-drag-box", async () => {
  const p = await mid(BOX);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  await page.mouse.move(p.x + 45, p.y + 17, { steps: 12 }); await wait(100);
  await page.mouse.up(); await wait(500);
});
await step("04-esc-mid-drag", async () => {
  const p = await mid(BOX);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  await page.mouse.move(p.x - 30, p.y + 10, { steps: 8 });
  await page.keyboard.press("Escape"); await page.mouse.up(); await wait(400);
});
await step("05-nudge", async () => { await page.keyboard.press("ArrowLeft"); await wait(150); await page.keyboard.press("ArrowLeft"); await wait(150); await page.keyboard.press("Shift+ArrowUp"); await wait(300); });
await step("06-undo-redo", async () => { await page.keyboard.press("Control+z"); await wait(300); await page.keyboard.press("Control+z"); await wait(300); await page.keyboard.press("Control+Shift+z"); await wait(400); });
await step("07-click-empty", async () => { await page.mouse.click(500, 650); await wait(400); });
await step("08-tab-L01", async () => { await page.click('[data-sheet-tab="L1"]'); await wait(1200); });
await step("09-click-detail", async () => { const p = await mid("[data-open-typical]"); await page.mouse.click(p.x, p.y); await wait(400); });
await step("10-typicals-panel", async () => { await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click()); await wait(500); await page.locator("[data-ty-open]").first().click(); await wait(800); });
await step("11-open-terminals", async () => { await page.locator("[data-ty-terminals]:not([disabled])").first().click(); await page.waitForSelector("[data-te-svg]"); await wait(800); });
const wire = await page.$$eval("[data-te-wire]", (all) => all[0]?.dataset.teWire ?? "");
const terms = await page.$$eval("[data-te-term]", (all) => all.map((e) => { const r = e.getBoundingClientRect(); return { name: e.dataset.teTerm, x: r.x, y: r.y, w: r.width, h: r.height }; }));
await step("12-wire-to-terminal", async () => {
  const p = await mid(`[data-te-wire="${wire}"]`);
  const last = terms[terms.length - 1];
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  await page.mouse.move(last.x + last.w / 2, last.y + last.h / 2, { steps: 12 }); await wait(100);
  await page.mouse.up(); await wait(700);
});
await step("13-wire-undo", async () => { await page.keyboard.press("Control+z"); await wait(700); });
await step("14-wire-let-go-nowhere", async () => {
  const p = await mid(`[data-te-wire="${wire}"]`);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  await page.mouse.move(p.x - 120, p.y - 60, { steps: 8 }); await page.mouse.up(); await wait(700);
});
await step("15-close-editor", async () => { await page.keyboard.press("Escape"); await wait(800); });
console.log("errors", JSON.stringify(errors));
await browser.close();
