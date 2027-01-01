// More of Excel's grid feel in the schedule grid, checked in a browser. Sources:
//   Fill handle: "To fill in decreasing order, drag up or to the left" (Excel's help, quoted on MrExcel);
//     "Holding the Ctrl key while dragging the fill handle will do the opposite of whatever the fill
//     handle does" (Excel Campus); "If you hold down Ctrl while dragging, Excel will fill 1, 2, 3" (MrExcel).
//   Tab then Enter: "Starting in B5 ... press Tab ... pressing Enter ... Excel will jump back to cell B6!" (MrExcel).
//   AutoComplete: "If the first few characters that you type in a cell match an existing entry in that
//     column, Excel automatically enters the remaining characters for you" (Microsoft); only once the
//     letters name one entry, not on numbers (BetterSolutions).
//   Shift+Backspace leaves only the active cell picked; Ctrl+Backspace scrolls back to it (GoSkills).
//   Ctrl+. moves the active cell clockwise to the next corner and keeps the pick (MrExcel).
//   Ctrl+Shift+" copies the value above into the cell and leaves it in edit mode (Exceljet).
//   F8 Extend Selection and Shift+F8 Add to Selection, named on the status bar (Dummies).
//   Cell Mode on the status bar: Enter while typing, Edit after F2 (Microsoft, "Excel status bar options").
//   Ctrl+H opens Find and Replace; Find Next, Replace All and Excel's replies (Microsoft, "Find or replace text and numbers on a worksheet").
//   Ctrl+Alt+V Paste Special: Column widths, Skip blanks, Transpose (Microsoft, "Paste options").
//   Ctrl+G Go To Special: Blanks, Constants, Visible cells only; "No cells were found." (Microsoft,
//     "Find and select cells that meet specific conditions").
//   Custom Sort: Sort by, Then by, Add Level (Microsoft, "Sort data in a range or table").
//   Text Filters, Custom AutoFilter, Filter by Selected Cell's Value (Microsoft, "Filter data in a range or table").
//   An edit in a filtered list keeps its row in view until Reapply, Ctrl+Alt+L (Microsoft, "Reapply a filter and sort").
//   Ctrl+0 hides the selected columns; Ctrl+Shift+0 unhides those inside the pick (Microsoft, "Keyboard shortcuts in Excel").
//   F4 repeats the last action, "such as a paste operation" (Microsoft, "Undo, redo, or repeat an action"); after typing, Excel's Repeat Typing.
//   node scripts/schedule-excel-more-walk.mjs http://127.0.0.1:5931
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { openSchedule, resetSchedulesJob } from "./lib/schedules-walk-kit.mjs";

const [base = "http://127.0.0.1:5931"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const errors = [];
let page;
const fresh = async () => {
  await page?.context().close();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await resetSchedulesJob(base);
  await openJob(page, base);
  await openSchedule(page, "camera");
  await page.waitForTimeout(400);
};
await fresh();

const G = "[data-schedule-grid]";
const picked = () => page.evaluate((G) => {
  const cells = [...document.querySelectorAll(`${G} tbody td.highlight, ${G} tbody td.highlight-selected`)].map((td) => [Number(td.dataset.x), Number(td.dataset.y)]);
  if (!cells.length) return "";
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  return `${Math.min(...xs)},${Math.min(...ys)}:${Math.max(...xs)},${Math.max(...ys)}`;
}, G);
const also = () => page.evaluate((G) => document.querySelectorAll(`${G} tbody td.is-also`).length, G);
const cursor = () => page.evaluate((G) => { const td = document.querySelector(`${G} tbody td.highlight-selected`); return td ? `${td.dataset.x},${td.dataset.y}` : ""; }, G);
const editor = () => page.evaluate((G) => { const f = document.querySelector(`${G} tbody td input, ${G} tbody td textarea`); return f ? { value: f.value, at: f.selectionStart, end: f.selectionEnd } : null; }, G);
const status = () => page.evaluate(() => [...document.querySelectorAll("[data-schedule] .sc-end-mode:not(.sc-sum-tag)")].map((t) => t.textContent).join("|"));
const summary = () => page.evaluate(() => [...document.querySelectorAll("[data-schedule] .sc-sum-tag > .sc-stat")].filter((s) => s.getClientRects().length > 0).map((s) => s.textContent).join("   "));
const fillButton = () => page.evaluate(() => { const b = document.querySelector("[data-schedule-grid] .sc-fill-options"); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const cell = (x, y) => page.locator(`${G} tbody td[data-x="${x}"][data-y="${y}"]`);
const text = async (x, y) => (await cell(x, y).textContent()) ?? "";
const X = 3; // Location
let bad = 0;
const check = (label, ok, got) => { if (!ok) bad += 1; console.log(`${ok ? "ok " : "NOT"} ${label}${ok ? "" : `  got ${JSON.stringify(got)}`}`); };
const settle = (ms = 400) => page.waitForTimeout(ms);
const center = async (x, y) => { const b = await cell(x, y).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const type = async (x, y, words) => { await cell(x, y).click(); await page.keyboard.type(words); await page.keyboard.press("Enter"); await settle(500); };
const handleTo = async (x, y, ctrl = false) => {
  const corner = await page.evaluate((G) => { const c = document.querySelector(`${G} .jss_corner`); const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, G);
  const to = await center(x, y);
  await page.mouse.move(corner.x, corner.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 });
  if (ctrl) await page.keyboard.down("Control");
  await page.mouse.up();
  if (ctrl) await page.keyboard.up("Control");
  await settle(700);
};

console.log("rows", await page.evaluate((G) => document.querySelectorAll(`${G} tbody tr`).length, G));

// Fill handle: up counts down; Ctrl copies a series and counts a number.
await type(X, 3, "Item3");
await cell(X, 3).click(); await settle(150);
await handleTo(X, 1);
check("fill handle dragged up counts down", [await text(X, 1), await text(X, 2)].join() === "Item1,Item2", [await text(X, 1), await text(X, 2)]);
await fresh();
await type(X, 1, "Item1");
await cell(X, 1).click(); await settle(150);
await handleTo(X, 3, true);
check("Ctrl at the drop copies Item1", [await text(X, 2), await text(X, 3)].join() === "Item1,Item1", [await text(X, 2), await text(X, 3)]);
await fresh();
await type(X, 1, "7");
await cell(X, 1).click(); await settle(150);
await handleTo(X, 3, true);
check("Ctrl at the drop counts 7 on as 8, 9", [await text(X, 2), await text(X, 3)].join() === "8,9", [await text(X, 2), await text(X, 3)]);
await cell(X, 1).click(); await settle(150);
await handleTo(X, 3);
check("no Ctrl copies 7", [await text(X, 2), await text(X, 3)].join() === "7,7", [await text(X, 2), await text(X, 3)]);
// The filled block stays picked, and the plan picks its rows' Devices with it, as a drag over them does.
const barWords = await page.evaluate(() => { const b = document.querySelector("[data-selection-bar]"); return b && !b.hidden ? b.textContent.replace(/\s+/g, " ").trim() : ""; });
check("after a fill the plan picks the filled rows", /\b3\b/.test(barWords) && (await picked()) === `${X},1:${X},3`, [barWords, await picked()]);

// Tab across, then Enter, goes back to the column the Tabs began in.
await fresh();
await cell(X, 1).click(); await settle(150);
await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await settle(150);
await page.keyboard.press("Enter"); await settle(200);
check("Tab, Tab, Enter lands under the start", (await picked()) === `${X},2:${X},2`, await picked());
await cell(X, 1).click(); await settle(150);
await page.keyboard.type("A"); await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await settle(500);
check("type, Tab, Enter lands under the start too", (await picked()) === `${X},2:${X},2`, await picked());
await page.keyboard.press("Control+z"); await settle(400);
await cell(X, 1).click(); await settle(150);
await page.keyboard.press("Tab"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await settle(200);
check("an arrow ends the run", (await picked()) === `${X + 1},3:${X + 1},3`, await picked());

// AutoComplete from the column.
await fresh();
const first = await text(X, 0);
console.log("location 0..4", JSON.stringify([await text(X, 0), await text(X, 1), await text(X, 2), await text(X, 3), await text(X, 4)]));
await cell(X, 1).click(); await settle(100);
const head = first.slice(0, 2).toLowerCase();
await page.keyboard.type(head); await settle(150);
const shown = await editor();
console.log("typed", head, "shown", JSON.stringify(shown));
const unique = (await Promise.all([0, 2, 3].map((y) => text(X, y)))).filter((v) => v.toLowerCase().startsWith(head) && v.toLowerCase() !== head);
const want = new Set(unique.map((v) => v.toLowerCase())).size === 1 ? unique[0] : null;
check("typing completes from the column when one entry fits", want ? shown?.value === head + want.slice(head.length) && shown.at === head.length && shown.end === want.length : shown?.value === head, { shown, want });
await page.keyboard.press("Enter"); await settle(500);
if (want) check("Enter takes the completed entry", (await text(X, 1)) === want, await text(X, 1));
await cell(X, 1).click(); await page.keyboard.type(head); await page.keyboard.press("Delete"); await settle(100);
check("Delete drops the completion", (await editor())?.value === head, await editor());
await page.keyboard.press("Escape"); await settle(200);

// Shift+Backspace, Ctrl+Backspace, Ctrl+., Ctrl+Shift+".
await cell(X, 1).click(); await cell(X + 1, 3).click({ modifiers: ["Shift"] }); await settle(150);
await page.keyboard.press("Control+."); await settle(100);
check("Ctrl+. goes to the top right corner", (await cursor()) === `${X + 1},1` && (await picked()) === `${X},1:${X + 1},3`, [await cursor(), await picked()]);
await page.keyboard.press("Control+."); await settle(100);
check("Ctrl+. again goes to the bottom right", (await cursor()) === `${X + 1},3`, await cursor());
await page.keyboard.press("Control+."); await page.keyboard.press("Control+."); await settle(100);
check("round to the top left", (await cursor()) === `${X},1`, await cursor());
await page.keyboard.press("Control+."); await page.keyboard.press("Control+."); await settle(100);
await page.keyboard.press("Shift+Backspace"); await settle(150);
check("Shift+Backspace leaves only the active cell", (await picked()) === `${X + 1},3:${X + 1},3`, await picked());
await cell(X, 2).click(); await settle(100);
await page.keyboard.press("Control+Shift+Quote"); await settle(150);
const copied = await editor();
check("Ctrl+Shift+\" puts the value above in, still editing", copied?.value === (await text(X, 1)) && copied?.at === copied?.value.length, copied);
await page.keyboard.press("Escape"); await settle(200);
const scroller = await page.evaluate((G) => { const g = document.querySelector(G); let el = g; while (el && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement; return Boolean(el); }, G);
if (scroller) {
  await cell(X, 0).click(); await settle(100);
  await page.evaluate((G) => { let el = document.querySelector(G); while (el && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement; el.scrollTop = el.scrollHeight; }, G);
  await settle(100);
  await page.keyboard.press("Control+Backspace"); await settle(200);
  const seen = await page.evaluate((G) => { const td = document.querySelector(`${G} tbody td[data-x="3"][data-y="0"]`).getBoundingClientRect(); let el = document.querySelector(G); while (el && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement; const box = el.getBoundingClientRect(); return td.top >= box.top - 1 && td.bottom <= box.bottom + 1; }, G);
  check("Ctrl+Backspace scrolls back to the active cell", seen, seen);
} else console.log("--  Ctrl+Backspace: the grid fits, nothing to scroll");

// F8 and Shift+F8.
await cell(X, 1).click(); await settle(100);
await page.keyboard.press("F8"); await settle(100);
check("F8 says Extend Selection", (await status()).includes("Extend Selection"), await status());
await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowRight"); await settle(150);
check("arrows grow the pick in Extend Selection", (await picked()) === `${X},1:${X + 1},2`, await picked());
await cell(X + 1, 4).click(); await settle(150);
check("a click grows the pick in Extend Selection", (await picked()) === `${X},1:${X + 1},4`, await picked());
await page.keyboard.press("F8"); await settle(100);
check("F8 again ends it", !(await status()).includes("Extend"), await status());
await cell(X, 1).click(); await settle(100);
await page.keyboard.press("Shift+F8"); await settle(100);
check("Shift+F8 says Add to Selection", (await status()).includes("Add to Selection"), await status());
await cell(X + 1, 3).click(); await settle(150);
check("a click adds a range in Add to Selection", (await also()) === 1 && (await picked()) === `${X + 1},3:${X + 1},3`, [await also(), await picked()]);
await page.keyboard.press("ArrowDown"); await settle(150);
check("an arrow moves on and keeps the pick", (await also()) >= 1 && (await cursor()) === `${X + 1},4`, [await also(), await cursor()]);
await page.keyboard.press("Shift+F8"); await settle(100);
check("Shift+F8 again ends it", (await status()) === "", await status());

// Status bar: Count, and Average and Sum over numbers (Microsoft, "View summary data on the status bar").
await fresh();
await cell(X, 0).click(); await cell(X, 5).click({ modifiers: ["Shift"] }); await settle(150);
check("a text pick shows its Count", (await summary()) === "Count: 4", await summary());
const M = X + 1; // Model: blank in every row, so numbers can go near the top, in view.
await type(M, 0, "2"); await type(M, 1, "4");
await cell(M, 0).click(); await cell(M, 1).click({ modifiers: ["Shift"] }); await settle(150);
check("numbers show Average, Count and Sum", (await summary()).replace(/\s+/g, " ") === "Average: 3 Count: 2 Sum: 6", await summary());
// Customize Status Bar (Microsoft, "Excel status bar options"): right-click the line; Minimum is off until picked.
const line = await page.locator("[data-schedule] [data-schedule-sync]").boundingBox();
await page.mouse.click(line.x + 20, line.y + line.height / 2, { button: "right" }); await settle(200);
const rowsOf = () => page.evaluate(() => [...document.querySelectorAll("[data-grid-status-menu] [data-status-option]")].map((b) => `${b.querySelector("span:not(.menu-tick-space)").textContent}${b.getAttribute("aria-checked") === "true" ? "+" : "-"}${b.querySelector("kbd")?.textContent ?? ""}`));
const before = await rowsOf();
check("right-click the status line opens Customize Status Bar", before.join("|") === "Cell Mode+|End Mode+|Selection Mode+|Average+3|Count+2|Numerical Count-2|Minimum-2|Maximum-4|Sum+6", before);
await page.locator('[data-status-option="min"]').click(); await settle(100);
check("picking Minimum adds Min to the line, menu still open", (await summary()) === "Average: 3   Count: 2   Min: 2   Sum: 6" && (await rowsOf()).length === 9, [await summary(), (await rowsOf()).length]);
await page.locator('[data-status-option="sum"]').click(); await settle(100);
check("turning Sum off takes it off the line", !(await summary()).includes("Sum"), await summary());
await page.keyboard.press("Escape"); await settle(100);
check("Esc closes the menu, the pick stays", (await rowsOf()).length === 0 && (await picked()) === `${M},0:${M},1`, [await rowsOf(), await picked()]);
const kept = await page.evaluate(() => document.documentElement.dataset.statusOff);
check("the choices are kept for next time", kept.split(" ").sort().join() === "max,numCount,sum", kept);
await page.mouse.click(line.x + 20, line.y + line.height / 2, { button: "right" }); await settle(200);
await page.locator('[data-status-option="min"]').click(); await page.locator('[data-status-option="sum"]').click();
await page.mouse.click(5, 5); await settle(150);
check("a press outside closes it", (await rowsOf()).length === 0, await rowsOf());
await cell(M, 0).click(); await cell(M, 1).click({ modifiers: ["Shift"] }); await settle(150);
await page.locator('[data-schedule] .sc-stat[data-stat="sum"]').click(); await settle(150);
const clip = await page.evaluate(() => navigator.clipboard.readText());
check("clicking Sum copies 6", clip === "6" && (await picked()) === `${M},0:${M},1`, [clip, await picked()]);
await page.keyboard.press("Control+Shift+Space"); await settle(150);
const all = await page.evaluate((G) => { const rows = document.querySelectorAll(`${G} tbody tr`).length; const cols = document.querySelectorAll(`${G} thead td[data-x]`).length; return { rows, cols }; }, G);
check("Ctrl+Shift+Space picks the whole sheet", (await picked()) === `0,0:${all.cols - 1},${all.rows - 1}`, [await picked(), all]);
await cell(M, 0).click(); await cell(M, 1).click({ modifiers: ["Shift"] }); await settle(150);
await cell(M, 0).click(); await settle(150);
check("one cell shows nothing", (await summary()) === "", await summary());

// Uneven numbers fill along their best-fit line (Microsoft, "Project values in a series": 1, 3, 4 -> 5.67, 7.17, 8.67).
await type(M, 0, "1"); await type(M, 1, "3"); await type(M, 2, "4");
await cell(M, 0).click(); await cell(M, 2).click({ modifiers: ["Shift"] }); await settle(150);
await handleTo(M, 4);
const trend = [await text(M, 3), await text(M, 4)].map((v) => Number(v).toFixed(2));
check("1, 3, 4 fills 5.67, 7.17", trend.join() === "5.67,7.17", trend);

// Auto Fill Options after a fill: Copy Cells and Fill Series.
await fresh();
await type(M, 1, "7");
await cell(M, 1).click(); await settle(150);
await handleTo(M, 3);
const fb = await fillButton();
check("Auto Fill Options shows after a fill", Boolean(fb), fb);
if (fb) {
  await page.mouse.click(fb.x, fb.y); await settle(250);
  const items = await page.evaluate(() => [...document.querySelectorAll(".canvas-menu .menu-item")].map((m) => m.textContent.trim()));
  check("it offers Copy Cells and Fill Series", items.join("|") === "Copy Cells|Fill Series", items);
  await page.locator(".canvas-menu .menu-item", { hasText: "Fill Series" }).click(); await settle(600);
  check("Fill Series counts 7 on as 8, 9", [await text(M, 2), await text(M, 3)].join() === "8,9", [await text(M, 2), await text(M, 3)]);
  check("the button stays after a pick", Boolean(await fillButton()), null);
  await page.keyboard.press("ArrowDown"); await settle(150);
  check("the next key puts it away", !(await fillButton()), await fillButton());
}

// Shift+F10 opens the cell's menu at the active cell.
await cell(X, 2).click(); await settle(150);
await page.keyboard.press("Shift+F10"); await settle(250);
const menu = await page.evaluate(() => document.querySelectorAll(".canvas-menu .menu-item").length);
check("Shift+F10 opens the cell menu", menu > 0, menu);
await page.keyboard.press("Escape"); await settle(200);

// The selection bar never covers the cells: with a long sync line it stays in the card's head.
await fresh();
await cell(M, 0).click(); await cell(M, 2).click({ modifiers: ["Shift"] }); await settle(500);
const barOver = await page.evaluate((G) => { const b = document.querySelector("[data-selection-bar]"); if (!b || b.hidden) return "no bar"; const r = b.getBoundingClientRect(); const t = document.querySelector(`${G} tbody`).getBoundingClientRect(); return r.bottom > t.top + 1 ? "over rows" : "clear"; }, G);
check("the selection bar keeps off the rows", barOver === "clear", barOver);

// AutoFilter (Microsoft, "Filter data in a range or table"; Excel Campus: Ctrl+Shift+L).
await cell(X, 1).click(); await settle(150);
await page.keyboard.press("Control+Shift+L"); await settle(200);
check("Ctrl+Shift+L turns Filter on", await page.evaluate((G) => document.querySelector(G).classList.contains("is-filter-on"), G), null);
const sheetHead = await page.locator(`${G} thead td[data-x="2"]`).boundingBox();
await page.mouse.click(sheetHead.x + sheetHead.width - 12, sheetHead.y + sheetHead.height / 2); await settle(250);
const listed = await page.evaluate(() => [...document.querySelectorAll("[data-filter-item]")].map((l) => l.textContent.trim()));
check("the Sheet filter lists B01 and B02", listed.join() === "B01,B02", listed);
await page.locator("[data-filter-all] input").click();
await page.locator(".sc-filter-check", { hasText: "B02" }).locator("input").click();
await page.locator("[data-filter-ok]").click(); await settle(300);
const showing = () => page.evaluate((G) => [...document.querySelectorAll(`${G} tbody tr`)].filter((r) => r.style.display !== "none").map((r) => Number(r.querySelector("td[data-y]")?.dataset.y)), G);
const rowsShown = await showing();
check("only B02's rows show", rowsShown.join() === "4,5,6,7,8,9,10", rowsShown);
check("the status line gives the count", (await status()).includes("7 of 11 records found"), await status());
check("the filtered column shows the funnel", await page.evaluate((G) => document.querySelector(`${G} thead td[data-x="2"]`).classList.contains("is-filtered"), G), null);
await cell(X, 4).click(); await settle(150);
check("then Filter Mode", (await status()).includes("Filter Mode"), await status());
await page.keyboard.press("ArrowUp"); await settle(150);
check("ArrowUp stays on the first row that shows", (await picked()) === `${X},4:${X},4`, await picked());
await page.keyboard.press("Control+Home"); await settle(150);
check("Ctrl+Home goes to the first row that shows", (await picked()) === `0,4:0,4`, await picked());
// Delete over a range that spans hidden rows clears only the rows that show.
await page.keyboard.press("Control+Shift+L"); await settle(200);
await page.keyboard.press("Control+Shift+L"); await settle(200);
await page.mouse.click(sheetHead.x + sheetHead.width - 12, sheetHead.y + sheetHead.height / 2); await settle(250);
await page.locator(".sc-filter-check", { hasText: "B02" }).locator("input").click();
await page.locator("[data-filter-ok]").click(); await settle(300);
check("Filter off and on again starts clear; B01 only now", (await showing()).join() === "0,1,2,3", await showing());
// Model holds words in a B01 row and a hidden B02 row; Delete on the whole column clears only B01's.
await page.keyboard.press("Control+Shift+L"); await settle(200);
await type(M, 0, "Kept1"); await type(M, 3, "Kept2"); await type(M, 4, "Hidden");
await page.keyboard.press("Control+Shift+L"); await settle(200);
await page.mouse.click(sheetHead.x + sheetHead.width - 12, sheetHead.y + sheetHead.height / 2); await settle(250);
await page.locator(".sc-filter-check", { hasText: "B02" }).locator("input").click();
await page.locator("[data-filter-ok]").click(); await settle(300);
await cell(M, 0).click(); await page.keyboard.press("Control+Space"); await settle(150);
await page.keyboard.press("Delete"); await settle(600);
await page.keyboard.press("Control+Shift+L"); await settle(300);
const after = await Promise.all([0, 3, 4].map((y) => text(M, y)));
check("Delete clears only the rows that show; Filter off shows every row", after.join() === ",,Hidden" && (await showing()).length === 11, after);
await page.keyboard.press("Control+z"); await settle(600);
check("one Ctrl+Z puts them back", [await text(M, 0), await text(M, 3)].join() === "Kept1,Kept2", [await text(M, 0), await text(M, 3)]);

// Ctrl+0 hides the picked columns and Ctrl+Shift+0 shows them again (Microsoft, "Keyboard shortcuts in Excel").
const colShown = (x) => page.evaluate(([G, x]) => { const h = document.querySelector(`${G} thead td[data-x="${x}"]`); return !!h && getComputedStyle(h).display !== "none"; }, [G, x]);
await cell(M, 1).click(); await settle(150);
await page.keyboard.press("Control+0"); await settle(300);
check("Ctrl+0 hides the picked column and the pick moves on", !(await colShown(M)) && (await picked()) === `${M + 1},1:${M + 1},1`, [await colShown(M), await picked()]);
await cell(X, 1).click(); await cell(M + 1, 1).click({ modifiers: ["Shift"] }); await settle(150);
await page.keyboard.press("Control+Shift+0"); await settle(300);
check("Ctrl+Shift+0 over its neighbours shows it again", await colShown(M), await colShown(M));
const tagHead = await page.evaluate((G) => document.querySelector(`${G} thead td[data-x="0"]`)?.textContent?.trim() ?? "", G);
await cell(0, 1).click(); await settle(150);
await page.keyboard.press("Control+0"); await settle(300);
check("Tag never hides", await colShown(0), tagHead);

// Ctrl+H: Find and Replace. Typing in the box stays in the box; Enter finds the next match; Replace All is one undo.
await fresh();
await cell(X, 0).click(); await settle(150);
const lobby = await text(X, 0);
await page.keyboard.press("Control+h"); await settle(200);
const boxUp = await page.evaluate(() => !!document.querySelector("[data-grid-find]") && document.activeElement?.matches("[data-find-what]"));
check("Ctrl+H opens Find and Replace with the cursor in Find what", boxUp, boxUp);
await page.keyboard.type("office"); await page.keyboard.press("Enter"); await settle(250);
check("Enter finds the next match by rows", (await picked()) === `${X},2:${X},2` && (await text(X, 0)) === lobby, [await picked(), await text(X, 0)]);
await settle(300);
const foundBar = await page.evaluate(() => [document.querySelector("[data-selection-bar]")?.textContent?.replace(/\s+/g, " ").trim() ?? "", document.activeElement?.matches("[data-find-what]")]);
check("the found row is the plan's pick, and typing stays in the box", foundBar[0].includes(await text(0, 2)) && foundBar[1], foundBar);
await page.locator("[data-find-with]").fill("Lab");
await page.locator("[data-find-all]").click(); await settle(600);
const note = await page.evaluate(() => document.querySelector("[data-find-note]")?.textContent ?? "");
check("Replace All says what it did and changes the cells", /^All done\. We made \d+ replacements?\.$/.test(note) && (await text(X, 2)).includes("Open Lab"), [note, await text(X, 2)]);
// The edit paints the app; the pressed button keeps the focus, so Esc next shuts the box, not the schedule.
const stayed = await page.evaluate(() => Boolean(document.activeElement?.closest("[data-grid-find]")));
check("Replace All leaves the focus in the box", stayed, stayed);
await page.locator("[data-find-what]").fill("nowhere-at-all"); await page.keyboard.press("Enter"); await settle(200);
check("a miss says so", (await page.evaluate(() => document.querySelector("[data-find-note]")?.textContent)) === "We couldn't find what you were looking for.");
await page.keyboard.press("Escape"); await settle(200);
const back = await page.evaluate(() => !document.querySelector("[data-grid-find]") && document.activeElement?.tagName === "TEXTAREA");
check("Esc closes the box and the grid takes keys again", back, back);
await page.keyboard.press("Control+z"); await settle(600);
check("one Ctrl+Z undoes the Replace All", (await text(X, 2)).includes("Open Office"), await text(X, 2));
await page.keyboard.press("Shift+F4"); await settle(200);
await page.keyboard.press("Control+h"); await settle(200);
await page.locator("[data-find-what]").fill("Corridor"); await page.keyboard.press("Enter"); await settle(200);
await page.keyboard.press("Escape"); await settle(150);
await cell(X, 0).click(); await settle(150);
await page.keyboard.press("Shift+F4"); await settle(200);
check("Shift+F4 finds the last search again", (await picked()) === `${X},1:${X},1`, await picked());

// Ctrl+F in a schedule is Excel's Find tab, not Find a Device; the Replace tab is one click away.
await cell(X, 0).click(); await settle(150);
await page.keyboard.press("Control+f"); await settle(200);
const findTab = await page.evaluate(() => ({ box: !!document.querySelector("[data-grid-find]"), device: !!document.querySelector("[data-find]"), withShown: !document.querySelector("[data-find-with]")?.closest("[hidden]"), tab: document.querySelector('[data-find-tab][aria-selected="true"]')?.textContent }));
check("Ctrl+F opens Excel's Find tab, not Find a Device", findTab.box && !findTab.device && !findTab.withShown && findTab.tab === "Find", findTab);
await page.locator('[data-find-tab="replace"]').click(); await settle(100);
const replaceTab = await page.evaluate(() => !document.querySelector("[data-find-with]")?.closest("[hidden]") && document.activeElement?.matches("[data-find-what]"));
check("the Replace tab shows Replace with", replaceTab, replaceTab);
await page.keyboard.press("Escape"); await settle(200);

await page.mouse.click(700, 250); await settle(300);
await page.keyboard.press("Control+f"); await settle(300);
const onPlan = await page.evaluate(() => [!!document.querySelector("[data-find]"), !!document.querySelector("[data-grid-find]")]);
check("after a click on the plan, Ctrl+F is still Find a Device", onPlan[0] && !onPlan[1], onPlan);
await page.keyboard.press("Escape"); await settle(200);

// The status line names Excel's Cell Mode while a cell is open.
await cell(M, 1).click(); await settle(150);
await page.keyboard.type("x"); await settle(150);
const modeTyped = await status();
await page.keyboard.press("F2"); await settle(100);
const modeF2 = await status();
await page.keyboard.press("Escape"); await settle(200);
check("Cell Mode reads Enter, then Edit after F2, then goes", modeTyped.includes("Enter") && modeF2.includes("Edit") && !(await status()).includes("Edit"), [modeTyped, modeF2, await status()]);

// Paste Special (Ctrl+Alt+V): Skip blanks keeps the cell under a blank; Transpose turns a column into a row; Column widths.
await fresh();
const D = 6; // Description
await type(M, 0, "P1"); await type(D, 1, "D1");
await cell(M, 0).click(); await cell(M, 1).click({ modifiers: ["Shift"] }); await page.keyboard.press("Control+c"); await settle(150);
await cell(D, 0).click(); await settle(150);
await page.keyboard.press("Control+Alt+v"); await settle(250);
check("Ctrl+Alt+V opens Paste Special", await page.locator("[data-grid-paste-special]").count() === 1);
await page.locator("[data-paste-skip]").check(); await page.locator("[data-paste-ok]").click(); await settle(600);
check("Skip blanks pastes P1 and keeps D1 under the blank", [await text(D, 0), await text(D, 1)].join() === "P1,D1", [await text(D, 0), await text(D, 1)]);
await type(M, 1, "P2");
await cell(M, 0).click(); await cell(M, 1).click({ modifiers: ["Shift"] }); await page.keyboard.press("Control+c"); await settle(150);
await cell(X, 5).click(); await settle(150);
await page.keyboard.press("Control+Alt+v"); await settle(250);
await page.locator("[data-paste-transpose]").check(); await page.keyboard.press("Enter"); await settle(600);
check("Transpose lays the copied column along the row", [await text(X, 5), await text(M, 5), await text(X, 6)].join() === "P1,P2,", [await text(X, 5), await text(M, 5), await text(X, 6)]);
await page.keyboard.press("Control+z"); await settle(600);
check("one Ctrl+Z undoes it", (await text(X, 5)) !== "P1", await text(X, 5));
const widthOf = (x) => page.evaluate(([G, x]) => Math.round(document.querySelector(`${G} thead td[data-x="${x}"]`).getBoundingClientRect().width), [G, x]);
await cell(X, 0).click(); await page.keyboard.press("Control+c"); await settle(150);
await cell(D, 0).click(); await settle(150);
await page.keyboard.press("Control+Alt+v"); await settle(250);
await page.locator('input[name="paste-what"][value="widths"]').check(); await page.locator("[data-paste-ok]").click(); await settle(400);
check("Column widths gives Description Location's width and keeps its words", (await widthOf(D)) === (await widthOf(X)) && (await text(D, 0)) === "P1", [await widthOf(D), await widthOf(X), await text(D, 0)]);
await page.keyboard.press("Control+Alt+v"); await settle(250);
await page.keyboard.press("Escape"); await settle(200);
const escState = [await page.locator("[data-grid-paste-special]").count(), await page.evaluate(() => document.activeElement?.tagName)];
check("Esc closes Paste Special and the grid takes keys again", escState[0] === 0 && escState[1] === "TEXTAREA", escState);

// Go To Special: Blanks in a picked range, then type and Ctrl+Enter fills only those (Excel's fill-the-blanks way).
await fresh();
await type(M, 1, "x");
await cell(M, 0).click(); await cell(M, 3).click({ modifiers: ["Shift"] }); await settle(150);
await page.keyboard.press("Control+g"); await settle(250);
check("Ctrl+G opens Go To Special", (await page.locator("[data-grid-goto]").count()) === 1);
await page.locator("[data-goto-ok]").click(); await settle(300);
const blanksPick = [await picked(), await also()];
await page.keyboard.type("B"); await page.keyboard.press("Control+Enter"); await settle(600);
check("Blanks picks the empty cells; Ctrl+Enter fills only them", [0, 1, 2, 3].map((y) => "").length === 4 && (await Promise.all([0, 1, 2, 3].map((y) => text(M, y)))).join() === "B,x,B,B", [blanksPick, await Promise.all([0, 1, 2, 3].map((y) => text(M, y)))]);
await page.keyboard.press("Control+z"); await settle(600);
await cell(D, 0).click(); await cell(D, 2).click({ modifiers: ["Shift"] }); await settle(150);
await page.keyboard.press("Control+g"); await settle(250);
await page.locator('input[name="goto-kind"][value="constants"]').check(); await page.keyboard.press("Enter"); await settle(400);
const said = await page.evaluate(() => document.body.innerText.includes("No cells were found."));
check("Constants in an empty range says No cells were found.", said, said);
// After a press on the plan, Ctrl+0 is the plan's Fit sheet again, not Hide.
await cell(M, 1).click(); await settle(150);
await page.mouse.click(700, 250); await settle(400);
await page.keyboard.press("Control+0"); await settle(300);
check("after a plan click Ctrl+0 leaves the columns be", await colShown(M), await colShown(M));

// Custom Sort from the header menu: Sheet Z to A, then Tag Z to A.
await fresh();
await cell(X, 0).click(); await settle(150);
await page.locator(`${G} thead td[data-x="2"]`).click({ button: "right" }); await settle(250);
await page.locator(".canvas-menu .menu-item", { hasText: "Custom Sort" }).click(); await settle(250);
check("Custom Sort opens the Sort box on the column it came from", (await page.locator('[data-sort-level="0"] [data-sort-col]').inputValue()) === "2");
await page.locator('[data-sort-level="0"] [data-sort-dir]').selectOption("1");
await page.locator("[data-sort-add]").click();
await page.locator('[data-sort-level="1"] [data-sort-col]').selectOption("0");
await page.locator('[data-sort-level="1"] [data-sort-dir]').selectOption("1");
await page.locator("[data-sort-ok]").click(); await settle(500);
const sorted = await Promise.all([0, 1, 2].map(async (y) => [await text(2, y), await text(0, y)]));
const desc = sorted[0][0] === "B02" && sorted[0][1].localeCompare(sorted[1][1], undefined, { numeric: true }) > 0 && sorted[1][1].localeCompare(sorted[2][1], undefined, { numeric: true }) > 0;
const arrow = await page.evaluate((G) => document.querySelector(`${G} thead td[data-x="2"]`).className, G);
check("Sheet Z to A, then Tag Z to A; the arrow marks Sheet", desc && /arrow-/.test(arrow), [sorted, arrow]);
const keysBack = await page.evaluate(() => document.activeElement?.tagName);
check("the grid takes keys again after the Sort box", keysBack === "TEXTAREA", keysBack);

// Text Filters: Location begins with "Co" shows Corridor and Copy Room only.
await fresh();
await cell(X, 0).click(); await settle(150);
await page.keyboard.press("Control+Shift+L"); await settle(200);
const locHead = await page.locator(`${G} thead td[data-x="${X}"]`).boundingBox();
await page.mouse.click(locHead.x + locHead.width - 12, locHead.y + locHead.height / 2); await settle(250);
await page.locator("[data-filter-text]").click(); await settle(100);
await page.locator('[data-filter-op="begins"]').click(); await settle(250);
const opShown = await page.locator('[data-custom-op="1"]').inputValue();
await page.keyboard.type("Co"); await page.keyboard.press("Enter"); await settle(400);
const coRows = await Promise.all((await showing()).map((y) => text(X, y)));
check("Text Filters, Begins With Co, shows Corridor and Copy Room only", opShown === "begins" && coRows.length === 2 && coRows.every((v) => v.startsWith("Co")), [opShown, coRows]);
// Excel keeps an edited row in view until Reapply: no row vanishes under the cursor.
const coY = (await showing())[0];
await type(X, coY, "Hall"); await settle(300);
check("an edit that fails the filter keeps its row in view", (await showing()).includes(coY) && (await text(X, coY)) === "Hall", [await showing(), await text(X, coY)]);
await page.keyboard.press("Control+Alt+l"); await settle(400);
check("Ctrl+Alt+L reapplies the filter and hides it", !(await showing()).includes(coY) && (await showing()).length === 1, await showing());
await page.keyboard.press("Control+z"); await settle(600);
const back2 = await page.evaluate(() => document.activeElement?.tagName);
check("the grid takes keys again after Custom AutoFilter", back2 === "TEXTAREA", back2);
await page.keyboard.press("Control+Shift+L"); await settle(200);
// Right-click a cell: Filter by Selected Cell's Value.
await cell(2, 4).click({ button: "right" }); await settle(250);
const b02 = await text(2, 4);
await page.locator(".canvas-menu .menu-item", { hasText: "Filter by Selected Cell's Value" }).click(); await settle(400);
const byVal = await Promise.all((await showing()).map((y) => text(2, y)));
check("Filter by Selected Cell's Value shows that Sheet's rows only", byVal.length > 0 && byVal.every((v) => v === b02) && byVal.length < 11, [b02, byVal]);
await page.keyboard.press("Control+Shift+L"); await settle(200);

// The cell menu sorts by the cell's column, as Excel's right-click Sort does.
await fresh();
await cell(0, 3).click({ button: "right" }); await settle(250);
await page.locator(".canvas-menu .menu-item", { hasText: "Sort Z to A" }).click(); await settle(500);
const tagsDown = await Promise.all([0, 1, 2].map((y) => text(0, y)));
check("right-click Sort Z to A sorts by that column", tagsDown[0].localeCompare(tagsDown[1], undefined, { numeric: true }) > 0 && tagsDown[1].localeCompare(tagsDown[2], undefined, { numeric: true }) > 0, tagsDown);
// Excel sorts once: typing into the sorted column leaves the row where it is until the next sort.
await cell(3, 0).click({ button: "right" }); await settle(250);
await page.locator(".canvas-menu .menu-item", { hasText: "Sort A to Z" }).click(); await settle(500);
const firstTag = await text(0, 0);
await type(3, 0, "Zzz room");
check("an edit in a sorted column leaves its row in place", (await text(0, 0)) === firstTag && (await text(3, 0)) === "Zzz room" && (await picked()) === "3,1:3,1", [firstTag, await text(0, 0), await text(3, 0), await picked()]);
await cell(3, 0).click({ button: "right" }); await settle(250);
await page.locator(".canvas-menu .menu-item", { hasText: "Sort A to Z" }).click(); await settle(500);
const lastShown = await page.evaluate((G) => [...document.querySelectorAll(`${G} tbody td[data-x="3"]`)].map((t) => t.textContent).filter(Boolean).pop(), G);
check("the next sort puts it in its place", lastShown === "Zzz room" && (await text(0, 0)) !== firstTag, [lastShown, await text(0, 0)]);
await page.keyboard.press("Control+z"); await settle(600);
await cell(2, 0).click({ button: "right" }); await settle(250);
const menuWords = await page.evaluate(() => [...document.querySelectorAll(".canvas-menu .menu-item")].map((m) => m.textContent.trim()));
await page.keyboard.press("Escape"); await settle(150);
check("no Clear Filter or Reapply while nothing is filtered", !menuWords.some((w) => w.startsWith("Clear Filter") || w.startsWith("Reapply")), menuWords);

// The grid's vertical bar runs beside the rows, under the header, as Excel's does: it never
// covers the last column's filter button, even while it shows just after a scroll.
await fresh();
await cell(20, 0).click(); await settle(150);
await page.keyboard.press("Control+Shift+L"); await settle(150);
const lastHead = await page.locator(`${G} thead td[data-x="20"]`).boundingBox();
const railTop = await page.evaluate(() => { const r = [...document.querySelectorAll("[data-schedule-grid-wrap] > .scroll-rail[data-scroll-rail='vertical']")].find((t) => t.getClientRects().length && !t.classList.contains("is-off")); return r ? r.getBoundingClientRect().top : null; });
await page.mouse.click(lastHead.x + lastHead.width - 14, lastHead.y + lastHead.height / 2); await settle(300);
const lastMenu = await page.evaluate(() => Boolean(document.querySelector("[data-grid-filter-menu]")));
check("the vertical bar starts under the header and the last filter button opens", railTop !== null && railTop >= lastHead.y + lastHead.height - 1 && lastMenu, [railTop, lastHead.y + lastHead.height, lastMenu]);
await page.keyboard.press("Escape"); await settle(150);

// Typing on a gray cell says why instead of doing nothing, as Excel's locked-cell alert does.
await fresh();
const alerts = () => page.evaluate(() => [...document.querySelectorAll("[role=alert], [role=status]")].map((n) => n.textContent.trim()).filter((t) => t.startsWith("Plot")).join("|"));
const grayX = await page.evaluate((G) => Number([...document.querySelectorAll(`${G} tbody tr:first-child td.readonly[data-x]`)].map((t) => t.dataset.x).find((x) => x !== "0" && x !== "2")), G);
await cell(grayX, 1).click(); await page.keyboard.type("z"); await settle(250);
check("typing on a gray cell says why, no Enter mode", (await alerts()).includes("Plot") && !(await status()).includes("Enter") && !(await editor()), [await alerts(), await status()]);
await page.locator("[data-toast-close]").first().click(); await settle(200);
const gone = await alerts();
await cell(grayX, 1).click(); await page.keyboard.press("Delete"); await settle(250);
check("Delete on a gray cell says why too", gone === "" && (await alerts()).includes("Plot"), [gone, await alerts()]);
await cell(X, 1).click(); await page.keyboard.type("q"); await settle(150);
check("typing on a cell that takes words still opens it", (await editor())?.value === "q" && (await status()).includes("Enter"), [await editor(), await status()]);
await page.keyboard.press("Escape"); await settle(150);

// F4 puts the last entry into the picked cells, as Excel's Repeat Typing does; a Delete repeats as a clear.
await fresh();
await cell(X, 1).click(); await page.keyboard.type("Zebra Hall"); await page.keyboard.press("Enter"); await settle(300);
await cell(X, 3).click(); await page.keyboard.down("Shift"); await cell(X, 5).click(); await page.keyboard.up("Shift"); await settle(150);
const before3 = await text(X, 3);
await page.keyboard.press("F4"); await settle(400);
check("F4 repeats the typed entry on every picked cell, the pick kept", (await text(X, 3)) === "Zebra Hall" && (await text(X, 4)) === "Zebra Hall" && (await text(X, 5)) === "Zebra Hall" && (await picked()) === `${X},3:${X},5`, [await text(X, 3), await text(X, 5), await picked()]);
await page.keyboard.press("Control+z"); await settle(400);
check("one Ctrl+Z takes the whole repeat back", (await text(X, 3)) === before3 && (await text(X, 5)) !== "Zebra Hall" && (await text(X, 1)) === "Zebra Hall", [await text(X, 3), await text(X, 5), await text(X, 1)]);
await cell(X, 4).click(); await page.keyboard.type("Yak Den"); await page.keyboard.press("Enter"); await settle(300);
await cell(X, 1).click(); await page.keyboard.press("Delete"); await settle(300);
const cleared = await text(X, 1);
await cell(X, 4).click(); await page.keyboard.press("F4"); await settle(300);
check("after a Delete, F4 clears", cleared !== "Zebra Hall" && (await text(X, 4)) !== "Yak Den", [cleared, await text(X, 4)]);
await cell(grayX, 1).click(); await settle(150); await page.keyboard.press("F4"); await settle(300);
check("F4 on a gray cell says why and changes nothing", (await alerts()).includes("Plot"), [await alerts(), await page.evaluate(() => document.activeElement?.className)]);

check("no page errors", errors.length === 0, errors);
await browser.close();
process.exit(bad ? 1 : 0);
