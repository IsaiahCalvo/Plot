// Excel's nonadjacent pick (Ctrl+click) and moving cells by their border, in the schedule grid.
// Sources (Microsoft Support):
//   Select cell contents in Excel: "To select non-adjacent cells and cell ranges, hold Ctrl and select the cells."
//   Move or copy cells and cell contents: point to the border of the selection, drag to move; hold Ctrl to copy;
//     "Excel warns you if you are going to replace"; "You cannot move or copy nonadjacent ... by using the mouse."
//   Keyboard shortcuts in Excel: Enter and Tab move within the selected range; Ctrl+Enter fills the selected cells.
//   node scripts/schedule-excel-ranges-walk.mjs http://127.0.0.1:5931 [shots-dir]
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
const G = "[data-schedule-grid]";
const picked = () => page.evaluate((G) => {
  const cells = [...document.querySelectorAll(`${G} tbody td.highlight`)].map((td) => [Number(td.dataset.x), Number(td.dataset.y)]);
  if (!cells.length) return "";
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  return `${Math.min(...xs)},${Math.min(...ys)}:${Math.max(...xs)},${Math.max(...ys)}`;
}, G);
const also = () => page.evaluate((G) => [...document.querySelectorAll(`${G} tbody td.is-also`)].map((td) => `${td.dataset.x},${td.dataset.y}`).join(" "), G);
const cursor = () => page.evaluate((G) => { const td = document.querySelector(`${G} tbody td.highlight-selected`); return td ? `${td.dataset.x},${td.dataset.y}` : ""; }, G);
const cell = (x, y) => page.locator(`${G} tbody td[data-x="${x}"][data-y="${y}"]`);
const text = async (x, y) => (await cell(x, y).textContent()) ?? "";
const settle = (ms = 400) => page.waitForTimeout(ms);
const center = async (x, y) => { const b = await cell(x, y).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
const ctrlClick = (x, y) => cell(x, y).click({ modifiers: ["Control"] });
const typeAt = async (x, y, value) => { await cell(x, y).click(); await page.keyboard.type(value); await page.keyboard.press("Enter"); await settle(500); };
let bad = 0;
const check = (label, ok, got) => { if (!ok) bad += 1; console.log(`${ok ? "ok " : "NOT"} ${label}${ok ? "" : `  got ${JSON.stringify(got)}`}`); };
const said = (words) => page.evaluate((words) => document.body.innerText.includes(words), words);
const X = 6; // Description: takes typing, empty in this job.

await fresh();
await typeAt(X, 1, "A"); await typeAt(X, 3, "B"); await typeAt(X, 6, "C");
// Ctrl+click and Ctrl+drag add ranges; the earlier ones stay washed.
await cell(X, 1).click(); await ctrlClick(X, 3); await settle(200);
check("Ctrl+click keeps the first cell and adds the second", (await also()) === `${X},1` && (await picked()) === `${X},3:${X},3`, [await also(), await picked()]);
const linked = await page.evaluate((G) => document.querySelectorAll(`${G} tbody tr.is-linked`).length, G);
check("both rows' Devices are picked on the plan", linked === 2, linked);
const a = await center(X - 3, 6), b = await center(X - 2, 7);
await page.keyboard.down("Control"); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up(); await page.keyboard.up("Control"); await settle(200);
check("Ctrl+drag adds a third range", (await also()) === `${X},1 ${X},3` && (await picked()) === `${X - 3},6:${X - 2},7`, [await also(), await picked()]);
// Enter walks every range in the order picked, and round again.
await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await settle(150);
check("Enter walks the last range", (await cursor()) === `${X - 2},7`, await cursor());
await page.keyboard.press("Enter"); await settle(150);
await page.keyboard.press("Enter"); await settle(150);
check("Enter goes on to the first range, then the next", (await cursor()) === `${X},3`, [await cursor(), await also()]);
// Ctrl+Enter fills every picked cell; Delete clears them all; each one undo step.
await page.keyboard.type("Fill"); await page.keyboard.press("Control+Enter"); await settle(700);
const filled = [await text(X, 1), await text(X, 3), await text(X - 3, 6), await text(X - 2, 7)];
check("Ctrl+Enter fills every range", filled.every((v) => v === "Fill"), filled);
await page.keyboard.press("Delete"); await settle(700);
const cleared = [await text(X, 1), await text(X, 3), await text(X - 3, 6)];
check("Delete clears every range", cleared.every((v) => v === ""), cleared);
await page.keyboard.press("Control+z"); await settle(700);
check("one undo brings every range back", (await text(X, 1)) === "Fill" && (await text(X - 2, 7)) === "Fill", [await text(X, 1), await text(X - 2, 7)]);
await page.keyboard.press("Control+z"); await settle(700);
// Copy: ranges in the same columns stack; others say Excel's words.
await cell(X, 1).click(); await ctrlClick(X, 6); await page.keyboard.press("Control+c"); await settle(200);
const clip = await page.evaluate(() => navigator.clipboard.readText());
check("copy stacks ranges that share columns", clip.replace(/\r/g, "") .trim() === "A\nC", clip);
await cell(X, 1).click(); await ctrlClick(X + 1, 2); await page.keyboard.press("Control+c"); await settle(300);
check("copy of ranges in no line says Excel's words", await said("won't work on multiple selections"), "no message");
// A plain click starts over.
await cell(X, 2).click(); await settle(150);
check("a plain click drops the other ranges", (await also()) === "" && (await picked()) === `${X},2:${X},2`, [await also(), await picked()]);

// Drag a range's border: it moves, the outline snaps to cells, one undo step, the range stays picked.
await fresh();
await typeAt(X, 1, "D1"); await typeAt(X, 2, "D2");
await cell(X, 1).click(); await cell(X, 2).click({ modifiers: ["Shift"] }); await settle(150);
const top = await center(X, 1);
const edge = { x: top.b.x + 2, y: top.y };
await page.mouse.move(edge.x, edge.y); await settle(80);
check("the border shows the move pointer", await page.evaluate((G) => document.querySelector(G).classList.contains("is-move-edge"), G), "no move pointer");
await page.mouse.down();
const dest = await center(X, 6);
await page.mouse.move(dest.b.x + 2, dest.y, { steps: 8 }); await settle(150);
const snap = await page.evaluate(([G, X]) => { const o = document.querySelector(".sc-grid-move")?.getBoundingClientRect(); const c = document.querySelector(`${G} tbody td[data-x="${X}"][data-y="6"]`).getBoundingClientRect(); return o ? [Math.round(o.left - c.left), Math.round(o.top - c.top)] : null; }, [G, X]);
check("the outline sits on the cells it will land in", snap && Math.abs(snap[0]) <= 1 && Math.abs(snap[1]) <= 1, snap);
if (shots) await page.screenshot({ path: `${shots}/move-drag.png` });
await page.mouse.up(); await settle(800);
check("the range moved", (await text(X, 6)) === "D1" && (await text(X, 7)) === "D2" && (await text(X, 1)) === "" && (await text(X, 2)) === "", [await text(X, 1), await text(X, 6), await text(X, 7)]);
check("the moved range stays picked", (await picked()) === `${X},6:${X},7`, await picked());
await page.keyboard.press("Control+z"); await settle(700);
check("one undo puts it back", (await text(X, 1)) === "D1" && (await text(X, 6)) === "", [await text(X, 1), await text(X, 6)]);
// Ctrl held: a copy, the first range keeps its words.
await cell(X, 1).click(); await cell(X, 2).click({ modifiers: ["Shift"] }); await settle(150);
await page.mouse.move(edge.x, edge.y); await page.mouse.down();
await page.keyboard.down("Control"); await page.mouse.move(dest.b.x + 2, dest.y, { steps: 8 }); await page.mouse.up(); await page.keyboard.up("Control"); await settle(800);
check("Ctrl+drag copies the range", (await text(X, 1)) === "D1" && (await text(X, 6)) === "D1" && (await text(X, 7)) === "D2", [await text(X, 1), await text(X, 6)]);
// A move onto words asks first: Cancel keeps both, Replace replaces.
await cell(X, 1).click(); await cell(X, 2).click({ modifiers: ["Shift"] }); await settle(150);
await typeAt(X, 3, "Keep");
await cell(X, 1).click(); await cell(X, 2).click({ modifiers: ["Shift"] }); await settle(150);
const to3 = await center(X, 3);
await page.mouse.move(edge.x, edge.y); await page.mouse.down(); await page.mouse.move(to3.b.x + 2, to3.y, { steps: 6 }); await page.mouse.up(); await settle(300);
const asked = await page.locator("[data-grid-replace]").isVisible().catch(() => false);
check("a move onto words asks first", asked, "no question");
if (shots && asked) await page.screenshot({ path: `${shots}/replace.png` });
if (asked) {
  await page.keyboard.press("Escape"); await settle(400);
  check("Esc keeps both ranges", (await text(X, 1)) === "D1" && (await text(X, 3)) === "Keep", [await text(X, 1), await text(X, 3)]);
  await page.mouse.move(edge.x, edge.y); await page.mouse.down(); await page.mouse.move(to3.b.x + 2, to3.y, { steps: 6 }); await page.mouse.up(); await settle(300);
  await page.click("[data-grid-replace-go]"); await settle(800);
  check("Replace moves it over", (await text(X, 3)) === "D1" && (await text(X, 4)) === "D2" && (await text(X, 1)) === "" && (await text(X, 2)) === "", [await text(X, 1), await text(X, 2), await text(X, 3), await text(X, 4)]);
}
// Plot's own cells neither move nor take a move.
// Found by its header: the storage columns (Data rate, FPS, Motion %, Days) came in ahead of it and a fixed 12 fell on one of them.
const roX = await page.evaluate((G) => Number([...document.querySelectorAll(`${G} thead td[data-x]`)].find((td) => td.textContent.trim() === "Lens (H)")?.dataset.x ?? 12), G);
await cell(roX - 2, 1).click(); await settle(150);
const src = await center(roX - 2, 1), onto = await center(roX, 1);
await page.mouse.move(src.b.x + 2, src.y); await page.mouse.down(); await page.mouse.move(onto.x, onto.y, { steps: 6 }); await page.mouse.up(); await settle(400);
check("a move onto Plot's cells is refused, with why", await said("Plot fills some of those cells from the plan"), "no message");
check("no page errors", errors.length === 0, errors);
await browser.close();
process.exit(bad ? 1 : 0);
