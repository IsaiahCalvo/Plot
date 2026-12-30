// Deleting a plan Sheet, and undoing that, change the job's Unplaced list and
// its count in place (stencil.ts "unplaced" slot), with the Stencil open and
// scrolled: no full repaint. The rows the patch brings in still pick and delete
// (one listener on the well).
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/sheet-delete-patch-walk.mjs http://localhost:8811/
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const failed = [];
const check = (ok, what) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) failed.push(what); };
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(2500);
const fulls = () => page.evaluate(() => globalThis.__plotPaints.full);
const well = () => page.evaluate(() => ({ rows: document.querySelectorAll("[data-unplaced-well] .unplaced-row").length, count: document.querySelector("[data-unplaced-well] .cat-count")?.textContent, hint: Boolean(document.querySelector("[data-unplaced-well] .unplaced-hint")) }));
if ((await page.getAttribute('.icon-rail [data-left-panel="stencil"]', "aria-pressed")) !== "true") await page.click('.icon-rail [data-left-panel="stencil"]');
await wait(600);
// Scroll the Stencil so its floating bar shows: a bar in the pane used to make every words patch a full repaint.
await page.hover("[data-stencil-body]");
await page.mouse.wheel(0, 200);
await wait(300);
let f0 = await fulls();
await page.click('[data-sheet-tab="B1"]', { button: "right" });
await wait(300);
await page.click('[data-sheet-item="delete"]');
await wait(400);
await page.click("[data-sheet-delete-go]");
await wait(800);
let w = await well();
check(await fulls() === f0 && w.rows > 0 && w.count === String(w.rows) && !w.hint, `Delete Sheet B1: its Devices show as Unplaced, no full repaint (${JSON.stringify(w)})`);
const first = page.locator("[data-unplaced-well] [data-select-device]").first();
await first.scrollIntoViewIfNeeded();
await first.click();
await wait(400);
check(await first.getAttribute("aria-current") === "true", "a row the patch brought in picks its Device");
await page.locator("[data-unplaced-well] [data-delete-device]").first().click();
await wait(400);
check(await page.$("[data-delete-dialog]") !== null, "its trash opens the Delete confirm");
await page.click("[data-delete-cancel]");
await wait(400);
f0 = await fulls();
await page.keyboard.press("Control+z");
await wait(800);
w = await well();
check(await fulls() === f0 && w.rows === 0 && w.count === "0" && w.hint && await page.$('[data-sheet-tab="B1"]') !== null, `Undo brings B1 back and empties Unplaced, no full repaint (${JSON.stringify(w)})`);
check(errors.length === 0, `no page errors ${JSON.stringify(errors)}`);
await browser.close();
console.log(JSON.stringify({ failed }));
process.exit(failed.length ? 1 : 0);
