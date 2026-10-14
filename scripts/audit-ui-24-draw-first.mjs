// UI audit 24: edits draw before the file saves (round 23's Left item 2).
// Slows every save to 2.5 s, then makes ten different edits the way Isaiah
// would. While the walk waits for each edit to show, its save is held, so the
// edit must show on the desk with the save dot still "saving", however busy the
// PC (on a quiet one it shows in 0.2 to 1.3 s); the job read back from the
// disk afterwards must hold every edit. Before the fix each edit waited for
// the save, so it showed after about 2.5 s and a second press asked again.
// UI audit 25 adds an eleventh: a View's Ctrl + wheel zoom, three notches that
// show while the save is held and that one Undo takes back together.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/audit-ui-24-draw-first.mjs http://127.0.0.1:5974 docs/ui/audit-ui/round-24
import { chromium } from "playwright";
import { gotoApp, reloadApp } from "./lib/app-boot.mjs";
import { resetViewportJob } from "./lib/viewport-owns-kit.mjs";
import { armTool, enterPlan, selectTool } from "./lib/control-sweep-draw.mjs";
import { pickDevice } from "./lib/round7-edits.mjs";
import { writeFileSync } from "node:fs";
import { count, readPlt, savedToDisk, sheetsOf, slowSaves, timed, timedUntil, twoCorners } from "./lib/audit-ui-24-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-24-draw-first.mjs <base url> <out dir>");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const file = await resetViewportJob(baseUrl);
// A View beside the plan on B1, for the wheel zoom (UI audit 25).
const fresh = readPlt(file);
sheetsOf(fresh).find((sheet) => sheet.id === "B1").views = [{ id: "V1", xIn: 25.5, yIn: 2, widthIn: 5, heightIn: 4, zoom: 1 }];
writeFileSync(file, JSON.stringify(fresh));
// Its own job by name: the jobs root may hold others (the School of the rows look).
await gotoApp(page, baseUrl);
await page.evaluate(() => sessionStorage.clear());
await reloadApp(page);
await page.click('[data-open-path*="Viewport Owns"]');
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(400);
await slowSaves(page);
const steps = [];
const SHAPES = "[data-viewport-world] [data-shape-id]";
const DEVICES = "button.device-mark[data-device-id]";
const TABS = "[data-sheet-tab]";
const note = (name, result) => {
  steps.push({ name, ...result });
  console.log(JSON.stringify({ name, ...result }));
};

// 0 A View's wheel zoom (UI audit 25): three notches show while the save is
// held, and one Undo takes all three back (the paint leaves the step open).
const VIEW_WORDS = "[data-sheet-view-move]";
const zoomWords = () => page.locator(VIEW_WORDS).first().textContent();
const label = await page.locator(VIEW_WORDS).first().boundingBox();
await page.mouse.dblclick(label.x + 10, label.y + label.height / 2);
await page.waitForTimeout(400);
const frame = await page.locator("[data-sheet-view]").first().boundingBox();
await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
const wheel = { words: [] };
// The three Ctrl + wheel notches go to the View's own wheel listener in one
// burst, each read as it lands: a busy PC's 600 ms gap between real notches
// would end the step by the clock and prove nothing about the paint.
note("wheel zoom a View", await timedUntil(page, async () => {
  wheel.words = await page.evaluate(([x, y, sel]) => {
    const words = [];
    for (let i = 0; i < 3; i += 1) {
      document.elementFromPoint(x, y)?.dispatchEvent(new WheelEvent("wheel", { clientX: x, clientY: y, deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true }));
      words.push(document.querySelector(sel)?.textContent ?? "");
    }
    return words;
  }, [frame.x + frame.width / 2, frame.y + frame.height / 2, VIEW_WORDS]);
}, (sel) => document.querySelector(sel)?.textContent?.includes("220%"), VIEW_WORDS));
await page.screenshot({ path: `${outDir}/d00-view-zoom-before-save-1366.png` });
await savedToDisk(page);
await page.waitForTimeout(800);
await page.keyboard.press("Control+z");
await page.waitForTimeout(400);
wheel.undo = await zoomWords();
await page.keyboard.press("Control+y");
await page.waitForTimeout(400);
wheel.redo = await zoomWords();
await savedToDisk(page);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
console.log(JSON.stringify({ name: "wheel words", ...wheel }));

// 1 Draw a Rectangle (Once: back to Select with it picked).
await enterPlan(page);
await armTool(page, "rectangle");
let shapes = await count(page, SHAPES);
let corner = null;
note("draw rectangle", await timed(page, async () => { corner = await twoCorners(page, -200, -120); }, SHAPES, shapes + 1));
await page.screenshot({ path: `${outDir}/d01-rectangle-before-save-1366.png` });
await savedToDisk(page);

// 2 Delete it with the Delete key.
note("delete shape", await timed(page, () => page.keyboard.press("Delete"), SHAPES, shapes));
await savedToDisk(page);

// 3 Draw again, then the Eraser on its top edge.
await armTool(page, "rectangle");
corner = await twoCorners(page, -200, -120);
await page.waitForFunction(([sel, n]) => document.querySelectorAll(sel).length === n, [SHAPES, shapes + 1]);
await savedToDisk(page);
await armTool(page, "erase");
note("erase", await timed(page, () => page.mouse.click(corner.x + 30, corner.y), SHAPES, shapes));
await savedToDisk(page);

shapes = await count(page, SHAPES);

// 4 Delete a Device: the dialog's Leave a gap.
await selectTool(page);
const devices = await count(page, DEVICES);
await pickDevice(page, 0);
await page.keyboard.press("Delete");
await page.waitForSelector("[data-delete-mode]", { timeout: 4000 });
note("delete device", await timed(page, () => page.click('[data-delete-mode="gap"]'), DEVICES, devices - 1));
await savedToDisk(page);


// 5 Duplicate the Sheet from its tab's menu.
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
let tabs = await count(page, TABS);
await page.click('[data-sheet-tab="B1"]', { button: "right" });
await page.waitForTimeout(300);
await page.getByRole("menuitem", { name: "Duplicate…" }).first().click();
await page.waitForSelector("[data-duplicate-confirm]", { timeout: 4000 });
note("duplicate sheet", await timed(page, () => page.click("[data-duplicate-confirm]"), TABS, tabs + 1, 4000, true));
await page.screenshot({ path: `${outDir}/d02-duplicate-before-save-1366.png` });
await savedToDisk(page);

// 6 Add a Sheet with the tabs' +.
tabs = await count(page, TABS);
await page.click(".tab-add");
await page.waitForSelector("[data-add-sheet-card] button[type=submit]", { timeout: 4000 });
note("add sheet", await timed(page, () => page.click("[data-add-sheet-card] button[type=submit]"), TABS, tabs + 1, 4000, true));
await savedToDisk(page);

// 7, 8 The Camera Schedule's Print menu: its set button twice (Take off, Put in, or the other way).
await page.locator("[data-desk]").first().focus();
await page.keyboard.press("Alt+4");
await page.click('[data-open-schedule="camera"]');
await page.click('[data-sc-print="camera"] summary');
await page.waitForSelector("[data-print-set]", { timeout: 4000 });
// The menu opens upward and stays inside the window (at 1366 x 768 its top ran 86 px above it).
const menuTop = await page.evaluate(() => document.querySelector('[data-sc-print="camera"] .sc-print-menu')?.getBoundingClientRect().top ?? -1);
console.log(JSON.stringify({ name: "print menu inside the window", menuTop }));
for (const shot of [true, false, false]) {
  const was = await page.getAttribute("[data-print-set]", "data-print-set");
  const flip = was === "on" ? "off" : "on";
  note(was === "on" ? "put in the set" : "take off the set", await timed(page, () => page.click("[data-print-set]"), `[data-print-set="${flip}"]`, 1));
  if (shot) await page.screenshot({ path: `${outDir}/d03-print-set-before-save-1366.png` });
  await savedToDisk(page);
}
// 9 In the set, it lists the columns it prints: leave one out, and "Print Plot's columns" shows.
if ((await page.getAttribute("[data-print-set]", "data-print-set")) === "off" && (await count(page, "[data-print-cols] input[type=checkbox]")) > 0) {
  note("leave a column out", await timed(page, () => page.locator("[data-print-cols] input[type=checkbox]").last().click(), "[data-print-reset]", 1));
  await savedToDisk(page);
}

// The disk holds every edit.
await page.waitForTimeout(500);
const job = readPlt(file);
const b1 = sheetsOf(job).find((sheet) => sheet.id === "B1");
const disk = {
  sheets: sheetsOf(job).length,
  tabs: await count(page, TABS),
  b1Shapes: b1?.shapes?.length ?? 0,
  shapesOnDesk: shapes,
  devices: job.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === "B1").length,
  devicesOnDesk: devices - 1,
  viewZoom: Number((b1?.views?.[0]?.zoom ?? 0).toFixed(3)),
};
const late = steps.filter((s) => !s.seen || s.dot !== "saving");
// Three notches: 130, 169, 220%; one Undo takes all three back; Redo puts them back and saves.
const wheelOk = wheel.words.join() === ["130%", "169%", "220%"].map((p) => `View · ${p} · Esc leaves`).join() && wheel.undo.includes("100%") && wheel.redo.includes("220%") && disk.viewZoom === 2.197;
const pass = wheelOk && menuTop >= 0 && late.length === 0 && errors.length === 0 && disk.sheets === disk.tabs && disk.b1Shapes === disk.shapesOnDesk && disk.devices === disk.devicesOnDesk;
console.log(JSON.stringify({ pass, disk, late: late.map((s) => s.name), errors }));
await browser.close();
if (!pass) process.exitCode = 1;
