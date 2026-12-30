// UI walk for the scale pass: 60 Sheets, the schedule fixes, Title block mode,
// 1024 wide, the phone, and keyboard only. Screenshots to OUT; PASS/FAIL lines.
// Needs the same dev server and jobs root as scale-walk.mjs.
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import * as P from "./perf-lib.mjs";

const OUT = process.env.OUT ?? "docs/ui/build-v3/scale-perf";
const ROOT = process.env.PLOT_JOBS_ROOT;
const BIG = "Big Hospital/Big Hospital.plt";
const DEMO = "Demo Office/Demo Office.plt";
mkdirSync(OUT, { recursive: true });
const lines = [];
const check = (name, ok, detail = "") => {
  lines.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  console.log(lines.at(-1));
};
const shot = (page, name, o = {}) => page.screenshot({ path: path.join(OUT, `${name}.png`), ...o });
function reset() {
  if (process.env.PLOT_PRISTINE && ROOT) execSync(`rm -rf "${ROOT}" && cp -r "${process.env.PLOT_PRISTINE}" "${ROOT}"`);
}
const wait = (page, ms = 300) => page.waitForTimeout(ms);

async function sixtySheets() {
  reset();
  const { browser, page, errors } = await P.launch();
  await P.openPlot(page, BIG, 2500);
  const rail = () => page.evaluate(() => {
    const r = document.querySelector("[data-sheet-tab-rail]");
    const s = r?.querySelector("[data-sheet-tabs]");
    return { cls: r?.className ?? "", left: s?.scrollLeft ?? 0, sel: document.querySelector('[data-sheet-tab][aria-selected="true"]')?.textContent ?? "" };
  });
  const start = await rail();
  check("60 Sheets: the strip shows it is cut and offers the list", start.cls.includes("is-overflow") && start.cls.includes("is-cut-end"), start.cls);
  await shot(page, "01-tabs-60-sheets-1440", { clip: { x: 44, y: 0, width: 1000, height: 56 } });
  const strip = await page.locator("[data-sheet-tabs]").boundingBox();
  await page.mouse.move(strip.x + 200, strip.y + strip.height / 2);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 120); await wait(page, 60); }
  const wheeled = await rail();
  check("mouse wheel scrolls the tab strip", wheeled.left > 200 && wheeled.cls.includes("is-cut-start"), `scrollLeft ${wheeled.left}`);
  await shot(page, "02-tabs-wheeled-1440", { clip: { x: 44, y: 0, width: 1000, height: 56 } });
  await page.click("[data-sheets-menu]");
  await wait(page);
  const items = await page.locator(".canvas-menu .menu-item").count();
  check("the list names every Sheet", items === 60, `${items} rows`);
  await shot(page, "03-sheet-list-1440");
  await page.locator(".canvas-menu .menu-item", { hasText: "E13" }).click();
  await wait(page, 1200);
  check("picking E13 from the list opens it and scrolls its tab into view", (await rail()).sel === "E13");
  await page.keyboard.press("Control+PageUp");
  await wait(page, 900);
  check("Ctrl+PageUp opens the previous Sheet", (await rail()).sel === "E12");
  await page.keyboard.press("Control+PageDown");
  await wait(page, 900);
  check("Ctrl+PageDown opens the next Sheet", (await rail()).sel === "E13");
  await shot(page, "04-tabs-e13-1440", { clip: { x: 44, y: 0, width: 1000, height: 56 } });
  check("no page errors (60 Sheets)", errors.length === 0, errors.join(" | "));
  await browser.close();
}

async function schedules() {
  reset();
  const file = path.join(ROOT, DEMO);
  const before = readFileSync(file, "utf8");
  const mtime = statSync(file).mtimeMs;
  const { browser, page, errors } = await P.launch();
  await P.openPlot(page, DEMO, 2500);
  const undoLabel = () => page.evaluate(() => document.querySelector("[data-history='undo']")?.getAttribute("aria-label") ?? "");
  const undoBefore = await undoLabel();
  await page.click('[data-left-panel="schedules"]');
  await wait(page);
  await page.click('[data-open-schedule="door"]');
  await wait(page, 2500);
  const rows = await page.evaluate(() => [...document.querySelectorAll(".schedule-card tbody tr")].map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent?.trim() ?? "").join(" | ")));
  check("Door Schedule pairs the Demo's front door reader and contact", rows.some((row) => row.includes("CR-1-01") && row.includes("DC-1-01")), rows.slice(0, 3).join(" / "));
  check("opening a schedule writes no undo step", (await undoLabel()) === undoBefore, await undoLabel());
  const after = readFileSync(file, "utf8");
  check("opening a schedule leaves the job file as it was", after === before && statSync(file).mtimeMs === mtime);
  const derived = rows.join(" ").match(/RECEPTION|LOBBY|OFFICE/i);
  check("blank Locations show the plan's rooms", Boolean(derived), derived?.[0] ?? "none");
  await shot(page, "05-door-schedule-1440");
  const cell = page.locator(".schedule-card tbody tr").nth(1).locator("td").nth(2);
  await cell.click({ button: "right" });
  await wait(page);
  const menus = await page.evaluate(() => ({
    grid: [...document.querySelectorAll(".jcontextmenu")].filter((m) => getComputedStyle(m).display !== "none" && m.childElementCount > 0).length,
    plot: document.querySelectorAll(".canvas-menu").length,
    rows: [...document.querySelectorAll(".canvas-menu .menu-item")].map((b) => b.textContent?.trim()),
  }));
  check("right-click on a schedule row opens one menu, Plot's", menus.grid === 0 && menus.plot === 1, menus.rows.join(", "));
  await shot(page, "06-schedule-row-menu-1440");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(page, 600);
  const tb = await page.locator("[data-title-block]").boundingBox();
  await page.mouse.dblclick(tb.x + tb.width / 2, tb.y + tb.height * 0.4);
  await wait(page, 1200);
  const over = await page.evaluate(() => { const b = document.querySelector(".props-body"); return b ? b.scrollWidth - b.clientWidth : -1; });
  check("Title block mode: the right panel does not scroll sideways", over === 0, `overflow ${over}px`);
  await shot(page, "07-title-block-panel-1440");
  check("no page errors (schedules)", errors.length === 0, errors.join(" | "));
  await browser.close();
}

async function narrow() {
  reset();
  const { browser, page, errors } = await P.launch({ w: 1024, h: 768 });
  await P.openPlot(page, DEMO, 2500);
  await page.click('.icon-rail [data-left-panel="stencil"]');
  await wait(page);
  await page.click('[data-left-panel="schedules"]');
  await wait(page);
  await page.click('[data-open-schedule="door"]');
  await wait(page, 1500);
  await page.click('.icon-rail [data-left-panel="stencil"]');
  await wait(page, 600);
  const fit = await page.evaluate(() => {
    const card = document.querySelector(".schedule-card")?.getBoundingClientRect();
    const close = document.querySelector("[data-close-schedule]")?.getBoundingClientRect();
    const title = document.querySelector(".sc-title")?.getBoundingClientRect();
    return card && close && title ? { in: close.right <= card.right + 0.5 && close.left >= card.left && close.width > 0, card: Math.round(card.width), overlap: title.right > close.left } : null;
  });
  check("1024: the schedule card keeps its close button on the card", Boolean(fit?.in), JSON.stringify(fit));
  await shot(page, "08-schedule-1024");
  await page.click(".sc-more > summary");
  await wait(page);
  await shot(page, "09-schedule-more-1024");
  const folded = await page.locator(".sc-menu .sc-menu-narrow:visible").count();
  check("1024: Find, Full width, Put on sheet and Import move into the … menu", folded === 4, `${folded} rows`);
  await page.keyboard.press("Escape");
  await P.openPlot(page, BIG, 2500);
  await shot(page, "10-big-hospital-1024");
  check("no page errors (1024)", errors.length === 0, errors.join(" | "));
  await browser.close();
}

async function phone() {
  reset();
  const { browser, ctx, page, errors } = await P.launch({ touch: true });
  await P.openPlot(page, BIG, 2500);
  const c = await ctx.newCDPSession(page);
  const box = await page.locator("[data-viewport]").boundingBox();
  await P.pinch(c, box.x + box.width / 2, box.y + box.height / 2, 80, 220, 14);
  await wait(page, 200);
  await shot(page, "11-phone-pinch-mid");
  await wait(page, 700);
  await shot(page, "12-phone-after-pinch");
  const marks = await page.evaluate(() => document.querySelectorAll("[data-device-layer] .device-mark").length);
  check("phone: 500-Device Sheet pinches and settles", marks > 400, `${marks} marks`);
  check("no page errors (phone)", errors.length === 0, errors.join(" | "));
  await browser.close();
}

async function keyboard() {
  reset();
  const { browser, page, errors } = await P.launch();
  await P.openPlot(page, DEMO, 2500);
  const focus = () => page.evaluate(() => {
    const a = document.activeElement;
    return { cls: a?.className?.toString() ?? "", name: a?.getAttribute("aria-label") ?? "", sel: a?.classList?.contains("is-selected") ?? false, tag: a?.tagName ?? "" };
  });
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.keyboard.press("Tab");
  const first = await focus();
  check("keyboard: Tab reaches the plan's Devices, named by tag and type", first.cls.includes("device-mark") && /,/.test(first.name), first.name);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const third = await focus();
  check("keyboard: arrows walk the Devices in tag order", third.name.startsWith("C-1-02"), third.name);
  const ring = await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return { x: r.x - 60, y: r.y - 40, width: r.width + 120, height: r.height + 80 }; });
  await shot(page, "13a-keyboard-focus-ring-crop", { clip: ring });
  await page.keyboard.press("Space");
  await wait(page, 400);
  check("keyboard: Space picks the focused Device", (await focus()).sel);
  await shot(page, "13-keyboard-device-focus-1440");
  await page.keyboard.press("Enter");
  await wait(page, 300);
  const field = await focus();
  check("keyboard: Enter on a picked Device opens its fields", ["INPUT", "SELECT", "TEXTAREA"].includes(field.tag), field.tag);
  await page.keyboard.press("Escape");
  await wait(page, 300);
  check("keyboard: Esc goes back to the Device", (await focus()).name.startsWith("C-1-02"));
  await page.keyboard.press("Escape");
  await wait(page, 400);
  await page.keyboard.press("Tab");
  const next = await focus();
  check("keyboard: the next Tab leaves the plan (one stop, not every Device)", !next.cls.includes("device-mark"), `${next.tag}.${next.cls.split(" ")[0]} ${next.name}`);
  const count = () => page.evaluate(() => document.querySelectorAll("[data-device-layer] .device-mark").length);
  const before = await count();
  await page.keyboard.press("/");
  await wait(page, 500);
  await page.keyboard.press("Tab");
  await wait(page, 200);
  const tile = await focus();
  await page.keyboard.press("ArrowRight");
  await wait(page, 200);
  const tile2 = await focus();
  check("keyboard: arrows walk the Stencil tiles", tile.cls.includes("tile") && tile2.cls.includes("tile") && tile.name !== tile2.name, `${tile.name} -> ${tile2.name}`);
  await page.keyboard.press("Enter");
  await wait(page, 600);
  const cursor = await page.evaluate(() => Boolean(document.querySelector("[data-key-place]")));
  check("keyboard: Enter arms the Block and shows a placement cursor", cursor);
  for (const key of ["ArrowRight", "ArrowRight", "ArrowDown"]) await page.keyboard.press(key);
  await wait(page, 200);
  await shot(page, "14-keyboard-place-cursor-1440");
  await page.keyboard.press("Enter");
  await wait(page, 900);
  await page.keyboard.press("Enter");
  await wait(page, 900);
  const after = await count();
  check("keyboard: Enter drops the Device at the cursor, and again beside it", after === before + 2, `${before} -> ${after}`);
  await page.keyboard.press("Escape");
  await wait(page, 400);
  await shot(page, "15-keyboard-placed-1440");
  check("no page errors (keyboard)", errors.length === 0, errors.join(" | "));
  await browser.close();
}

for (const run of [sixtySheets, schedules, narrow, phone, keyboard]) {
  try {
    await run();
  } catch (error) {
    check(`${run.name} ran to the end`, false, String(error).split("\n")[0]);
  }
}
console.log(`\n${lines.filter((l) => l.startsWith("PASS")).length} passed, ${lines.filter((l) => l.startsWith("FAIL")).length} failed`);
