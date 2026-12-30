// Checks for the riser, wall layout, typicals and schedule flash fixes (Oct 21), on the built site:
//   npm run site:build && (cd dist-site && python3 -m http.server 8123) &
//   node scripts/flash-fixes-walk.mjs http://localhost:8123
// - a press on a riser label, branch, backbone or closet, or a schedule-page row, never shows the
//   Viewport frame picked (it flashed blue on every click);
// - the terminal editor's pop-in plays on open only, not on each edit;
// - Esc while typing in a schedule cell puts the words back and keeps the row's Device picked (Excel);
// - Esc in a riser label drag keeps the label picked, so the arrows still nudge it (Visio);
// - a change in the closet card keeps the keyboard on that field.
import { chromium } from "playwright";

const [base = "http://localhost:8123"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failed = 0;
const check = (name, ok, got = "") => { if (!ok) failed += 1; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: ${JSON.stringify(got)}`}`); };
const boot = async () => {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
};
/** A point where the element itself takes the pointer (not empty paper inside its box, nor a bar over it). */
const pointOn = (sel) => page.evaluate((sel) => {
  for (const el of document.querySelectorAll(sel)) {
    const b = el.getBoundingClientRect();
    for (let fy = 0.1; fy < 1; fy += 0.1) for (let fx = 0.1; fx < 1; fx += 0.1) {
      const x = b.left + b.width * fx, y = b.top + b.height * fy;
      const stack = document.elementsFromPoint(x, y);
      if (stack[0]?.closest(".selection-bar, .popover, button")) continue;
      if (stack.slice(0, 5).some((n) => n.closest(sel))) return { x, y };
    }
  }
  return null;
}, sel);
const framePicked = () => page.evaluate(() => document.querySelector("[data-viewport-edge]")?.classList.contains("is-picked") ?? false);

await boot();
for (const [tab, sel, what] of [["C1", ".riser-sheet text[data-riser-label]", "a riser label"], ["C1", ".riser-sheet [data-riser-group]:not(text)", "a riser branch"], ["C1", ".riser-sheet [data-riser-backbone]", "a backbone"], ["C1", ".riser-sheet rect[data-open-closet]", "a closet box"], ["N1", "[data-open-row]", "a schedule-page row"]]) {
  await page.click(`[data-sheet-tab="${tab}"]`); await wait(800);
  await page.mouse.click(30, 870); await page.keyboard.press("Escape"); await wait(200);
  const at = await pointOn(sel);
  await page.mouse.move(at.x, at.y); await page.mouse.down(); await wait(100);
  const during = await framePicked();
  await page.mouse.up(); await wait(300);
  check(`a press on ${what} leaves the Viewport frame alone`, !during && !(await framePicked()), { during });
}

// Riser: Esc in a label drag keeps the pick; the arrows then nudge the label.
await page.click('[data-sheet-tab="C1"]'); await wait(800);
const key = await page.evaluate(() => document.querySelector(".riser-sheet text[data-riser-label]")?.dataset.riserLabel);
const lab = `.riser-sheet text[data-riser-label="${key}"] >> nth=0`;
let r = await page.locator(lab).boundingBox();
await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await wait(300);
r = await page.locator(lab).boundingBox();
await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + 50, r.y + 30, { steps: 8 });
await page.keyboard.press("Escape"); await wait(150); await page.mouse.up(); await wait(300);
const back = await page.locator(lab).boundingBox();
check("Esc puts the label back", Math.abs(back.x - r.x) < 1 && Math.abs(back.y - r.y) < 1, [r.x, back.x]);
check("and keeps it picked", await page.locator(".selection-bar").count() === 1);
await page.keyboard.press("ArrowRight"); await wait(300);
check("so an arrow nudges it", (await page.locator(lab).boundingBox()).x > back.x + 0.5);
await page.keyboard.press("Control+z"); await wait(400);

// Closet card: a change keeps the keyboard on the field.
const onBox = await pointOn(".riser-sheet rect[data-open-closet]");
await page.mouse.dblclick(onBox.x, onBox.y); await wait(700);
check("a double-click on a closet box opens its card", await page.locator("[data-closet-card]").count() === 1);
await page.focus("#cc-rack"); await page.keyboard.press("ArrowDown"); await wait(600);
check("a change in the card keeps the keyboard on that field", await page.evaluate(() => document.activeElement?.id) === "cc-rack", await page.evaluate(() => document.activeElement?.id));
await page.click("[data-closet-done]"); await wait(300);

// Terminal editor: the pop-in plays on open only.
await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click()); await wait(400);
await page.locator("[data-ty-open]").first().click(); await wait(600);
await page.locator("[data-ty-terminals]:not([disabled])").first().click(); await page.waitForSelector("[data-te-svg]"); await wait(500);
const anim = () => page.$eval(".te-dialog", (e) => getComputedStyle(e).animationName);
check("the terminal editor pops in when it opens", (await anim()) !== "none", await anim());
const wire = await page.$$eval("[data-te-wire]", (a) => a[0].dataset.teWire);
const terms = await page.$$eval("[data-te-term]", (all) => all.map((e) => { const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }));
const w = await page.locator(`[data-te-wire="${wire}"]`).boundingBox();
await page.mouse.move(w.x + w.width / 2, w.y + w.height / 2); await page.mouse.down();
await page.mouse.move(terms.at(-1).x, terms.at(-1).y, { steps: 10 }); await page.mouse.up(); await wait(150);
const opacity = await page.$eval(".te-dialog", (e) => getComputedStyle(e).opacity);
check("and not again on an edit (no blink)", (await anim()) === "none" && opacity === "1", [await anim(), opacity]);
await page.keyboard.press("Escape"); await wait(500);

// Schedule grid: Esc in a cell puts the words back and keeps the Device picked.
await boot();
await page.click('[data-left-panel="schedules"]'); await wait(400);
await page.click('[data-open-schedule="camera"]'); await page.waitForSelector("[data-schedule-grid] tbody td[data-x]"); await wait(600);
const cell = page.locator('[data-schedule-grid] tbody td[data-x="3"][data-y="1"]');
const was = await cell.textContent();
await cell.click(); await wait(400);
const rail = () => page.evaluate(() => [...document.querySelectorAll(".pp-body")].some((e) => e.innerText.includes("C-1-02")));
await page.keyboard.type("Nope"); await page.keyboard.press("Escape"); await wait(500);
check("Esc in a cell puts its words back", (await cell.textContent()) === was, await cell.textContent());
check("and keeps the row's Device in the right panel", await rail());
check("no page errors", errors.length === 0, errors);
console.log(failed ? `${failed} failed` : "all passed");
await browser.close();
process.exit(failed ? 1 : 0);
