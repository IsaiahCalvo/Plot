// Excel's mouse, fill, copy and column feel in the schedule grid, checked in a browser.
// Sources (Microsoft Support):
//   Move or copy cells: "Excel displays an animated moving border around cells that were cut or copied.
//     To cancel a moving border, press Esc."
//   Enter a series: "you can enter Item1 in a cell, and then fill the cells below ... with Item2, Item3";
//   Fill data automatically: "2, 2, 2, 2 ... type 2 in first cell only".
//   Change the column width: drag the boundary right of the heading; double-click it to fit the contents.
//   Keyboard shortcuts in Excel: Enter moves top to bottom within the selected range; Backspace clears
//     the cell and starts editing; Delete clears; F2 edits with the insertion point at the end.
//   Point to the cell, double-click: edit it in place.
//   node scripts/schedule-excel-mouse-walk.mjs http://127.0.0.1:5931
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { openSchedule, resetSchedulesJob } from "./lib/schedules-walk-kit.mjs";

const [base = "http://127.0.0.1:5931", shots = ""] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const errors = [];
let page;
const fresh = async () => {
  await page?.context().close();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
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
const cursor = () => page.evaluate((G) => { const td = document.querySelector(`${G} tbody td.highlight-selected`); return td ? `${td.dataset.x},${td.dataset.y}` : ""; }, G);
const editor = () => page.evaluate((G) => { const f = document.querySelector(`${G} tbody td input, ${G} tbody td textarea`); return f ? { value: f.value, at: f.selectionStart, end: f.selectionEnd } : null; }, G);
const cell = (x, y) => page.locator(`${G} tbody td[data-x="${x}"][data-y="${y}"]`);
const text = async (x, y) => (await cell(x, y).textContent()) ?? "";
const heads = await page.evaluate((G) => [...document.querySelectorAll(`${G} thead td[data-x]`)].map((td) => td.textContent?.trim()), G);
console.log("columns", JSON.stringify(heads));
const ro = await page.evaluate((G) => [...document.querySelectorAll(`${G} tbody tr:first-child td[data-x]`)].map((td) => td.classList.contains("readonly")), G);
console.log("readonly", JSON.stringify(ro));
const X = 3;
let bad = 0;
const check = (label, ok, got) => { if (!ok) bad += 1; console.log(`${ok ? "ok " : "NOT"} ${label}${ok ? "" : `  got ${JSON.stringify(got)}`}`); };
const esc = async () => { if (await editor()) await page.keyboard.press("Escape"); };
const settle = (ms = 400) => page.waitForTimeout(ms);
const center = async (x, y) => { const b = await cell(x, y).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };

// Click, drag, Shift+click.
await cell(X, 1).click(); await settle(150);
check("click picks one cell", (await picked()) === `${X},1:${X},1`, await picked());
const a = await center(X, 1), b = await center(X + 1, 3);
await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up(); await settle(150);
check("drag picks a range", (await picked()) === `${X},1:${X + 1},3`, await picked());
await cell(X, 1).click(); await cell(X + 1, 4).click({ modifiers: ["Shift"] }); await settle(150);
check("Shift+click extends", (await picked()) === `${X},1:${X + 1},4`, await picked());
// Enter inside a range walks the range.
await page.keyboard.press("Enter"); await settle(150);
check("Enter in a range keeps the range", (await picked()) === `${X},1:${X + 1},4` && (await cursor()) === `${X},2`, [await picked(), await cursor()]);
await page.keyboard.press("Tab"); await settle(150);
check("Tab in a range moves right in it", (await picked()) === `${X},1:${X + 1},4` && (await cursor()) === `${X + 1},2`, [await picked(), await cursor()]);
// Headers.
await page.locator(`${G} thead td[data-x="${X}"]`).click({ position: { x: 8, y: 8 } }); await settle(150);
const rows = await page.locator(`${G} tbody tr`).count();
check("column header picks the column", (await picked()) === `${X},0:${X},${rows - 1}`, await picked());
await page.locator(`${G} tbody tr:nth-child(3) td:first-child`).click(); await settle(150);
check("row number picks the row", (await picked()) === `0,2:${heads.length - 1},2`, await picked());

await fresh();
// Double-click edits in place, caret where clicked; F2 caret at end.
let was = await text(X, 1);
const box = (await center(X, 1)).b;
await page.mouse.dblclick(box.x + 4, box.y + box.height / 2); await settle(200);
const ed = await editor();
check("double-click edits in place", ed !== null && ed.value === was, ed);
check("double-click near the left puts the caret at the start", ed !== null && ed.at === 0 && ed.end === 0, ed);
await esc();
await cell(X, 1).click(); await page.keyboard.press("F2"); await settle(150);
const f2 = await editor();
check("F2 caret at the end", f2 !== null && f2.at === was.length && f2.end === was.length, f2);
await esc();
await fresh();
// In typing mode an arrow commits and moves (Excel's Enter mode).
await cell(X, 1).click(); await page.keyboard.type("Arr"); await page.keyboard.press("ArrowDown"); await settle(500);
check("typing then ArrowDown commits and moves down", (await text(X, 1)) === "Arr" && (await cursor()) === `${X},2` && !(await editor()), [await text(X, 1), await cursor(), await editor()]);
await page.keyboard.press("Control+z"); await settle(500);
await fresh();
was = await text(X, 1);
// After F2 an arrow moves the caret, not the cell.
await cell(X, 1).click(); await page.keyboard.press("F2"); await page.keyboard.press("ArrowLeft"); await settle(150);
const f2b = await editor();
check("after F2 ArrowLeft moves the caret", f2b !== null && f2b.at === Math.max(0, was.length - 1), f2b);
await esc();
await fresh();
// Delete clears; Backspace clears and edits.
await cell(X, 1).click(); await page.keyboard.press("Backspace"); await settle(150);
const bs = await editor();
check("Backspace clears and starts editing", bs !== null && bs.value === "", bs);
await esc(); await settle(300);
check("Esc after Backspace keeps the old value", (await text(X, 1)) === was, await text(X, 1));

await fresh();
// Copy: moving border, Esc drops it; paste lands.
await cell(X, 1).click(); await cell(X, 2).click({ modifiers: ["Shift"] }); await page.keyboard.press("Control+c"); await settle(150);
const ants = await page.evaluate((G) => document.querySelectorAll(`${G} .copying, ${G} .copying-top, ${G} [class*=copying]`).length, G);
check("copy shows a moving border", ants > 0, ants);
await page.keyboard.press("Escape"); await settle(150);
const antsAfter = await page.evaluate((G) => document.querySelectorAll(`${G} [class*=copying]`).length, G);
check("Esc drops the moving border", antsAfter === 0, antsAfter);

await fresh();
// Fill handle: Item1 fills Item2, Item3; a plain number copies.
await cell(X, 1).click(); await page.keyboard.type("Item1"); await page.keyboard.press("Enter"); await settle(600);
await cell(X, 1).click(); await settle(150);
const corner = await page.evaluate((G) => { const c = document.querySelector(`${G} .jss_corner`); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, shown: getComputedStyle(c).display !== "none" && r.width > 0 }; }, G);
check("fill handle shows on the picked cell", corner?.shown, corner);
if (corner?.shown) {
  const to = await center(X, 3);
  await page.mouse.move(corner.x, corner.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up(); await settle(700);
  const got = [await text(X, 1), await text(X, 2), await text(X, 3)];
  check("fill handle continues Item1 as Item2, Item3", got.join() === "Item1,Item2,Item3", got);
  await page.keyboard.press("Control+z"); await settle(600);
}
await page.keyboard.press("Control+z"); await settle(600);
check("undo back to the start", (await text(X, 1)) === was, await text(X, 1));

await fresh();
// Column resize: drag the boundary; double-click it fits.
const head = page.locator(`${G} thead td[data-x="${X}"]`);
const hb = await head.boundingBox();
await page.mouse.move(hb.x + hb.width - 2, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(hb.x + hb.width + 60, hb.y + hb.height / 2, { steps: 6 }); await page.mouse.up(); await settle(200);
const wide = (await head.boundingBox()).width;
check("drag the boundary widens the column", wide > hb.width + 40, [hb.width, wide]);
const hb2 = await head.boundingBox();
await page.mouse.dblclick(hb2.x + hb2.width - 2, hb2.y + hb2.height / 2); await settle(300);
const fit = (await head.boundingBox()).width;
check("double-click the boundary fits the column", Math.abs(fit - hb.width) < 6, [hb.width, fit]);

// Typing inside a walked range edits the walked cell; Enter keeps the words and walks on, range kept.
await fresh();
await cell(X, 1).click(); await cell(X, 3).click({ modifiers: ["Shift"] }); await settle(150);
await page.keyboard.press("Enter"); await settle(100);
await page.keyboard.type("Mid"); await page.keyboard.press("Enter"); await settle(600);
check("typing in a walked range edits the walked cell", (await text(X, 2)) === "Mid" && (await text(X, 1)) !== "Mid", [await text(X, 1), await text(X, 2)]);
check("Enter after typing walks on inside the range", (await picked()) === `${X},1:${X},3` && (await cursor()) === `${X},3`, [await picked(), await cursor()]);
await page.keyboard.press("Enter"); await settle(150);
check("Enter at the range's end wraps to its start", (await cursor()) === `${X},1`, await cursor());

// Esc drops the moving border first and keeps the pick; the next Esc lets go of the grid.
await cell(X, 1).click(); await page.keyboard.press("Control+c"); await settle(150);
await page.keyboard.press("Escape"); await settle(150);
check("first Esc keeps the pick", (await picked()) === `${X},1:${X},1`, await picked());
await page.keyboard.press("Escape"); await settle(150);
check("second Esc lets go of the grid", (await picked()) === "", await picked());

// A double-click in the middle of the header does not sort.
const order = async () => page.evaluate((G) => [...document.querySelectorAll(`${G} tbody tr td[data-x="0"]`)].map((td) => td.textContent).join("|"), G);
const before = await order();
const h0 = await page.locator(`${G} thead td[data-x="${X}"]`).boundingBox();
await page.mouse.dblclick(h0.x + 12, h0.y + h0.height / 2); await settle(300);
check("double-click on a header does not sort", (await order()) === before, "sorted");

// Fill: a double-click on the handle fills to the last row as a series, one undo step.
await fresh();
const rowsN = await page.locator(`${G} tbody tr`).count();
await cell(X, 0).click(); await page.keyboard.type("Rm7"); await page.keyboard.press("Enter"); await settle(600);
await cell(X, 0).click(); await settle(150);
await page.locator(`${G} .jss_corner`).dblclick(); await settle(800);
const lastV = await text(X, rowsN - 1);
check("double-click the fill handle fills to the last row", lastV === `Rm${7 + rowsN - 1}`, lastV);
check("the filled block stays picked", (await picked()) === `${X},0:${X},${rowsN - 1}`, await picked());
await page.keyboard.press("Control+z"); await settle(700);
check("one undo takes the whole fill back", (await text(X, 0)) === "Rm7" && (await text(X, 1)) !== "Rm8", [await text(X, 0), await text(X, 1)]);

// No flash and no jump: through a commit the cell keeps its pick mark every frame and the rows do not scroll.
await fresh();
const scroller = await page.evaluate((G) => { let n = document.querySelector(`${G} tbody`); while (n && n.scrollHeight <= n.clientHeight + 1) n = n.parentElement; if (n) { n.scrollTop = 60; n.dataset.walkScroll = "1"; } return n ? n.scrollTop : -1; }, G);
const yv = await page.evaluate((G) => { const rows = [...document.querySelectorAll(`${G} tbody tr`)]; const box = document.querySelector("[data-walk-scroll]")?.getBoundingClientRect(); const r = rows.find((tr) => box && tr.getBoundingClientRect().top > box.top + 40); return r ? Number(r.querySelector("td[data-y]")?.dataset.y) : 2; }, G);
await cell(X, yv).click(); await settle(150);
await page.evaluate(([G, X, Y]) => {
  window.__frames = [];
  const tick = () => { const td = document.querySelector(`${G} tbody td[data-x="${X}"][data-y="${Y}"]`); const next = document.querySelector(`${G} tbody td[data-x="${X}"][data-y="${Y + 1}"]`); window.__frames.push({ marked: Boolean(document.querySelector(`${G} tbody td.highlight-selected`)), text: td?.textContent ?? null, scroll: document.querySelector("[data-walk-scroll]")?.scrollTop ?? -1, next: next?.classList.contains("highlight-selected") }); if (window.__frames.length < 60) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}, [G, X, yv]);
await page.keyboard.type("Steady"); await page.keyboard.press("Enter"); await settle(1200);
const frames = await page.evaluate(() => window.__frames);
const after = frames.slice(frames.findIndex((f) => f.text === "Steady"));
check("no frame without a picked cell", frames.every((f) => f.marked), frames.filter((f) => !f.marked).length);
check("the words never blink out after Enter", after.length > 0 && after.every((f) => f.text === "Steady"), after.map((f) => f.text));
check("the rows do not scroll on commit", scroller < 0 || frames.every((f) => f.scroll === frames[0].scroll), [...new Set(frames.map((f) => f.scroll))]);

// Paste: one copied cell fills every picked cell; a block lands cell for cell; the pasted cells stay picked.
await fresh();
const src = await text(X, 0);
await cell(X, 0).click(); await page.keyboard.press("Control+c"); await settle(150);
await cell(X, 2).click(); await cell(X, 4).click({ modifiers: ["Shift"] }); await page.keyboard.press("Control+v"); await settle(800);
const pasted = [await text(X, 2), await text(X, 3), await text(X, 4)];
check("one copied cell fills the picked cells", pasted.every((v) => v === src), pasted);
check("the pasted cells stay picked", (await picked()) === `${X},2:${X},4`, await picked());
await page.keyboard.press("Control+z"); await settle(700);
check("one undo takes the paste back", (await text(X, 3)) !== src || src === "", await text(X, 3));
await cell(X, 0).click(); await cell(X + 1, 1).click({ modifiers: ["Shift"] }); await page.keyboard.press("Control+c"); await settle(150);
const block = [await text(X, 0), await text(X + 1, 0), await text(X, 1), await text(X + 1, 1)];
await cell(X, 5).click(); await page.keyboard.press("Control+v"); await settle(800);
const landed = [await text(X, 5), await text(X + 1, 5), await text(X, 6), await text(X + 1, 6)];
check("a copied block lands cell for cell", landed.join("|") === block.join("|"), [block, landed]);
check("the pasted block stays picked", (await picked()) === `${X},5:${X + 1},6`, await picked());
if (shots) await page.screenshot({ path: `${shots}/grid.png` });
check("no page errors", errors.length === 0, errors);
await browser.close();
process.exit(bad ? 1 : 0);
