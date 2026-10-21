// Flash hunt on the riser page (C01 of the site's Sample School): every gesture a
// person makes there, with every painted frame saved, so a flash, jump or full
// repaint shows. Then: python3 scripts/flash-frames.py <out dir>
//   npm run site:build && (cd dist-site && python3 -m http.server 8123) &
//   node scripts/flash-riser-walk.mjs http://localhost:8123 <out dir>
import { chromium } from "playwright";
import { flashProbe } from "./lib/flash-probe.mjs";

const [base = "http://localhost:8123", out = "flash-riser"] = process.argv.slice(2);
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

await step("01-open-C01", async () => { await page.click('[data-sheet-tab="C1"]'); await wait(1200); });
const key = await page.evaluate(() => document.querySelector(".riser-sheet text[data-riser-label]")?.dataset.riserLabel ?? "");
const lab = `.riser-sheet text[data-riser-label="${key}"]`;
await step("02-click-label", async () => { const p = await mid(lab); await page.mouse.click(p.x, p.y); await wait(300); });
await step("03-drag-label", async () => {
  const p = await mid(lab);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  await page.mouse.move(p.x + 40, p.y + 25, { steps: 12 }); await wait(80);
  await page.mouse.up(); await wait(400);
});
await step("04-esc-mid-drag", async () => {
  const p = await mid(lab);
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  await page.mouse.move(p.x - 30, p.y + 10, { steps: 8 });
  await page.keyboard.press("Escape"); await page.mouse.up(); await wait(400);
});
await step("05-nudge", async () => { await page.keyboard.press("ArrowRight"); await wait(150); await page.keyboard.press("ArrowRight"); await wait(150); await page.keyboard.press("Shift+ArrowDown"); await wait(300); });
await step("06-undo-redo", async () => { await page.keyboard.press("Control+z"); await wait(300); await page.keyboard.press("Control+z"); await wait(300); await page.keyboard.press("Control+Shift+z"); await wait(300); });
await step("07-retype", async () => {
  const p = await mid(lab); await page.mouse.dblclick(p.x, p.y); await wait(400);
  await page.keyboard.press("Control+a"); await page.keyboard.type("To lobby cams"); await page.keyboard.press("Escape"); await wait(600);
});
await step("08-retype-undo", async () => { await page.keyboard.press("Control+z"); await wait(600); });
const closet = await page.evaluate(() => document.querySelector(".riser-sheet rect[data-open-closet]")?.dataset.openCloset ?? "");
const box = `.riser-sheet rect[data-open-closet="${closet}"] >> nth=0`;
await step("09-click-closet", async () => { const p = await mid(box); await page.mouse.click(p.x, p.y - 20); await wait(300); });
await step("10-drag-closet", async () => {
  const b = await page.locator(box).boundingBox();
  const p = { x: b.x + 10, y: b.y + 10 };
  await page.mouse.move(p.x, p.y); await page.mouse.down();
  await page.mouse.move(p.x + 520, p.y, { steps: 25 }); await wait(200);
  await page.mouse.up(); await wait(600);
});
await step("11-closet-undo", async () => { await page.keyboard.press("Control+z"); await wait(600); });
await step("12-click-branch", async () => { const p = await mid('.riser-sheet [data-riser-group]:not(text)'); await page.mouse.click(p.x, p.y); await wait(400); });
await step("13-click-empty", async () => { await page.mouse.click(500, 600); await wait(400); });
await step("14-tab-to-G2", async () => { await page.click('[data-sheet-tab="G2"]'); await wait(1200); });
await step("15-tab-back-C1", async () => { await page.click('[data-sheet-tab="C1"]'); await wait(1200); });
await step("16-hover", async () => { const p = await mid(lab); await page.mouse.move(p.x - 200, p.y); await page.mouse.move(p.x, p.y, { steps: 10 }); await wait(400); await page.mouse.move(p.x, p.y + 200, { steps: 10 }); await wait(300); });
await step("18-dblclick-closet", async () => { const p = await mid(box); await page.mouse.move(p.x, p.y); await page.mouse.dblclick(p.x, p.y); await wait(800); });
console.log("double-click on a closet opens its card:", (await page.locator("[data-closet-card]").count()) === 1);
if (await page.locator("[data-closet-card]").count()) {
  await step("19-card-rack", async () => { await page.selectOption("[data-closet-rack]", "18"); await wait(800); });
  console.log("focus after a change in the card", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
  await step("20-card-done", async () => { await page.click("[data-closet-done]"); await wait(600); });
}
await step("17-zoom-wheel", async () => { await page.mouse.move(600, 300); for (let i = 0; i < 4; i += 1) { await page.mouse.wheel(0, -120); await page.keyboard.down("Control"); await page.mouse.wheel(0, -100); await page.keyboard.up("Control"); await wait(60); } await wait(600); });
console.log("errors", JSON.stringify(errors));
await browser.close();
