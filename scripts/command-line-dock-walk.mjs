// The command line opens, switches tab and closes by drawing only the tool bar
// (main.ts dockPaint). Checks: no full paint, the field has the keys and the
// letter, the grow and shrink still play, Esc hands the keys back to the desk,
// a later ordinary paint still patches (the last paint stayed in step), and a
// command run from it paints once.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/command-line-dock-walk.mjs http://localhost:8811/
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
const paints = () => page.evaluate(() => ({ ...globalThis.__plotPaints }));
const state = () => page.evaluate(() => ({
  shows: document.querySelector("[data-dock-slot]")?.dataset.slotShows,
  value: document.querySelector("[data-command-input]")?.value ?? null,
  focus: document.activeElement?.matches("[data-command-input]") ? "input" : document.activeElement?.closest("[data-desk]") ? "desk" : document.activeElement?.tagName,
  opening: Boolean(document.querySelector(".dock-search-host.is-opening")),
  closing: Boolean(document.querySelector(".dock-search-host.is-closing")),
  rows: document.querySelectorAll("[data-cl-list] .cl-row").length,
  tab: document.querySelector('[data-cl-tab][aria-selected="true"]')?.dataset.clTab ?? null,
  dock: document.querySelectorAll("[data-dock]").length,
}));
const vp = await page.locator("[data-viewport]").first().boundingBox();
await page.mouse.click(vp.x + 40, vp.y + 40);
await wait(400);
let p0 = await paints();
await page.keyboard.type("M");
let s = await state();
check(s.shows === "command-line" && s.value === "M" && s.focus === "input" && s.opening && s.rows > 0, `M opens the strip with M in it, the keys in it, the grow playing (${JSON.stringify(s)})`);
await page.keyboard.type("O");
s = await state();
check(s.value === "MO" && s.focus === "input", `a second letter types on (${s.value})`);
await page.keyboard.press("Tab");
s = await state();
check(s.tab === "blocks" && s.value === "MO" && s.focus === "input", `Tab switches to Blocks and keeps the words and the keys (${JSON.stringify(s)})`);
await page.keyboard.press("Tab");
await wait(300);
await page.keyboard.press("Escape");
s = await state();
check(s.shows === "dock" && s.value === null && s.focus === "desk" && s.closing && s.dock >= 1, `Esc shuts it, the shrink plays, the desk has the keys (${JSON.stringify(s)})`);
let p1 = await paints();
check(p1.full === p0.full, `open, type, Tab and Esc: no full paint (${p0.full} -> ${p1.full})`);
await wait(400);
// The search button opens it and, pressed again, shuts it.
await page.click("[data-open-command-line]");
s = await state();
check(s.shows === "command-line" && s.focus === "input", "the search button opens it");
await page.click("[data-open-command-line]");
await wait(400);
s = await state();
check(s.shows === "dock", "pressed again, it shuts");
// An ordinary paint afterwards still patches: open a Sheet's tab menu-free switch away and back.
p0 = await paints();
await page.click('[data-sheet-tab="B2"]');
await wait(600);
await page.click('[data-sheet-tab="B1"]');
await wait(600);
p1 = await paints();
check(p1.full === p0.full && p1.patch > p0.patch, `Sheet switches afterwards patch (${JSON.stringify(p0)} -> ${JSON.stringify(p1)})`);
// A command run from the strip paints once.
await page.keyboard.type("L");
await wait(200);
const serial0 = await page.evaluate(() => globalThis.__plotPaints.patch + globalThis.__plotPaints.full);
await page.keyboard.press("Enter");
await wait(300);
const serial1 = await page.evaluate(() => globalThis.__plotPaints.patch + globalThis.__plotPaints.full);
const tool = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);
check(tool === "line" && serial1 - serial0 === 1, `L then Enter arms Line in one paint (${serial1 - serial0} paints, tool ${tool})`);
await page.keyboard.press("Escape");
await wait(300);
check(errors.length === 0, `no page errors ${JSON.stringify(errors)}`);
await browser.close();
console.log(JSON.stringify({ failed }));
process.exit(failed.length ? 1 : 0);
