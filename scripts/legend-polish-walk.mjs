// The Legend rows window, polished (Isaiah, 2026-10-20), walked on the built test site:
// a symbol's Color or Line pick never dims the window (its opacity every frame, and the
// same element after), a dragged row stays between the first and last slot, and a renamed
// row prints on the Legend sheet with the field keeping focus.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/legend-polish-walk.mjs http://localhost:8811/ <out dir>
import { chromium } from "playwright";
const [base = "http://localhost:8811/", out = "."] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
page.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text()));
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate(() => document.querySelector('[data-sheet-tab="A2"]')?.click());
await page.waitForTimeout(1200);
await page.evaluate(() => document.querySelector('[data-rail-window="front-legend"]')?.click());
await page.waitForTimeout(800);
const W = '[data-rail-window-pop="front-legend"]';
// Watch the window's opacity every frame, to catch a flash.
await page.evaluate((w) => {
  window.__op = []; window.__same = [];
  const first = document.querySelector(w); first.__mark = 1; const app = document.getElementById("app"); app.__mark = 1;
  const tick = () => { const el = document.querySelector(`${w}`); window.__op.push(el ? Number(getComputedStyle(el).opacity) : -1); window.__same.push(`${el?.__mark ? "s" : "N"}${document.getElementById("app")?.__mark ? "" : "A"}`); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}, W);
const t0 = await page.evaluate(() => { window.__p0 = { ...globalThis.__plotPaints }; return performance.now(); });
await page.locator(`${W} [data-legend-symbol]`).first().click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/3a-pick.png` });
await page.locator('.fp-symbol-pick .fs-opt[data-style="line"]').click();
await page.waitForTimeout(900);
const op = await page.evaluate(() => window.__op);
console.log("focus after pick", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 90)));
console.log("opacity", op.map((v) => v.toFixed(2)).join(" "));
console.log("paints", await page.evaluate(() => [window.__p0, globalThis.__plotPaints]));
console.log("same", (await page.evaluate(() => window.__same)).join(" "));
await page.screenshot({ path: `${out}/3b-line.png` });
console.log("window still open", await page.locator(`${W}:not([hidden])`).count());
// Drag the third row far above the list and far below.
const grip = page.locator(`${W} [data-legend-grip]`).nth(2);
const box = await grip.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + box.width / 2 + i * 10, box.y + box.height / 2 - i * 30);
await page.waitForTimeout(200);
const r = await page.evaluate((w) => { const l = document.querySelector(`${w} .fp-words-list`).getBoundingClientRect(); const lifted = document.querySelector(`${w} .fp-words.is-lifted`).getBoundingClientRect(); return { listTop: l.top, liftedTop: lifted.top, liftedLeft: lifted.left, listLeft: l.left }; }, W);
console.log("drag up far", r);
await page.screenshot({ path: `${out}/3c-dragup.png` });
for (let i = 1; i <= 40; i++) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 600 + i * 40);
await page.waitForTimeout(200);
const r2 = await page.evaluate((w) => { const l = document.querySelector(`${w} .fp-words-list`).getBoundingClientRect(); const lifted = document.querySelector(`${w} .fp-words.is-lifted`).getBoundingClientRect(); return { listBottom: l.bottom, liftedBottom: lifted.bottom }; }, W);
console.log("drag down far", r2);
await page.screenshot({ path: `${out}/3d-dragdown.png` });
await page.mouse.up();
await page.waitForTimeout(800);
console.log("order", await page.evaluate((w) => [...document.querySelectorAll(`${w} .fp-words input`)].map((i) => i.value), W));
// Rename the first row.
const field = page.locator(`${W} [data-pp-edit="front-legend-words"]`).first();
await field.fill("Interior dome, Verkada CD53");
await field.press("Enter");
await page.waitForTimeout(900);
console.log("sheet text has it", await page.evaluate(() => document.body.innerText.includes("Interior dome, Verkada CD53") || [...document.querySelectorAll("svg text, text")].some((t) => t.textContent.includes("Interior dome"))));
console.log("focus", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
await page.screenshot({ path: `${out}/3e-rename.png` });
await ctx.close();
await browser.close();
