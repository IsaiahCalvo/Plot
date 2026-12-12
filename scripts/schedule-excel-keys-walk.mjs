// Excel's keys in the schedule grid, against Microsoft's "Keyboard shortcuts in Excel"
// (support.microsoft.com/en-us/office/keyboard-shortcuts-in-excel-1798d9d5-842a-42b8-9c99-9b7213f0040f):
// arrows, Enter, Shift+Enter, Tab, Shift+Tab, Shift+arrow, Ctrl+arrow, Home, Ctrl+Home, Ctrl+End,
// Shift+Space (row), Ctrl+Space (column), Ctrl+A, Page Down and Page Up, F2, Esc, type to replace, Ctrl+Z/Y, Ctrl+D and
// Ctrl+Enter (fill the picked cells). Point it at a dev server with a throwaway PLOT_JOBS_ROOT:
//   node scripts/schedule-excel-keys-walk.mjs http://127.0.0.1:5931
// Prints one line per key, ok or not, and exits 1 if any is not.
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { openSchedule, resetSchedulesJob } from "./lib/schedules-walk-kit.mjs";

const [base = "http://127.0.0.1:5931"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await resetSchedulesJob(base);
await openJob(page, base);
await openSchedule(page, "camera");
await page.waitForTimeout(400);

const picked = () => page.evaluate(() => {
  const cells = [...document.querySelectorAll("[data-schedule-grid] tbody td.highlight, [data-schedule-grid] tbody td.highlight-selected")].map((td) => [Number(td.dataset.x), Number(td.dataset.y)]);
  if (!cells.length) return "";
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  return `${Math.min(...xs)},${Math.min(...ys)}:${Math.max(...xs)},${Math.max(...ys)}`;
});
const editing = () => page.evaluate(() => Boolean(document.querySelector("[data-schedule-grid] tbody td input, [data-schedule-grid] tbody td textarea")));
const cell = (x, y) => page.locator(`[data-schedule-grid] tbody td[data-x="${x}"][data-y="${y}"]`);
const size = await page.evaluate(() => ({ cols: document.querySelectorAll("[data-schedule-grid] thead td[data-x]").length, rows: document.querySelectorAll("[data-schedule-grid] tbody tr").length }));
const X = 3; // Location: a cell that takes typing. Rows 0 to 3 hold words, the rest are blank.
const lastX = size.cols - 1, lastY = size.rows - 1;
let bad = 0;
const check = (label, ok, got) => { if (!ok) bad += 1; console.log(`${ok ? "ok " : "NOT"} ${label}${ok ? "" : `  got ${JSON.stringify(got)}`}`); };
const from = async (x, y) => { if (await editing()) await page.keyboard.press("Escape"); await cell(x, y).click(); await page.waitForTimeout(120); };
const key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(150); return picked(); };

const moves = [
  ["ArrowDown", 2, `${X},3:${X},3`], ["ArrowUp", 2, `${X},1:${X},1`], ["ArrowRight", 2, `${X + 1},2:${X + 1},2`], ["ArrowLeft", 2, `${X - 1},2:${X - 1},2`],
  ["Enter", 2, `${X},3:${X},3`], ["Shift+Enter", 2, `${X},1:${X},1`], ["Tab", 2, `${X + 1},2:${X + 1},2`], ["Shift+Tab", 2, `${X - 1},2:${X - 1},2`],
  ["Shift+ArrowDown", 2, `${X},2:${X},3`], ["Control+ArrowDown", 2, `${X},3:${X},3`], ["Control+ArrowDown", 4, `${X},${lastY}:${X},${lastY}`], ["Control+ArrowUp", 2, `${X},0:${X},0`],
  ["Home", 2, `0,2:0,2`], ["Control+Home", 2, `0,0:0,0`], ["Control+End", 2, `${lastX},${lastY}:${lastX},${lastY}`],
  ["Shift+Space", 2, `0,2:${lastX},2`], ["Control+Space", 2, `${X},0:${X},${lastY}`], ["Control+a", 2, `0,0:${lastX},${lastY}`],
  // The whole grid fits in one screen, so a screen down lands on the last row and a screen up on the first.
  ["PageDown", 2, `${X},${lastY}:${X},${lastY}`], ["PageUp", 2, `${X},0:${X},0`], ["Shift+PageDown", 2, `${X},2:${X},${lastY}`],
];
for (const [k, y, want] of moves) {
  await from(X, y);
  const got = await key(k);
  check(k, got === want, got);
}
await from(X, 1);
await key("F2");
check("F2 edits the cell", await editing(), "not editing");
await key("Escape");
check("Esc ends the edit", !(await editing()), "still editing");
const was = await cell(X, 1).textContent();
await from(X, 1);
await page.keyboard.type("Zq");
await key("Enter");
check("typing replaces, Enter moves down", (await cell(X, 1).textContent()) === "Zq" && (await picked()) === `${X},2:${X},2`, await cell(X, 1).textContent());
await key("Control+z");
await page.waitForTimeout(400);
check("Ctrl+Z undoes", (await cell(X, 1).textContent()) === was, await cell(X, 1).textContent());
await key("Control+y");
await page.waitForTimeout(400);
check("Ctrl+Y redoes", (await cell(X, 1).textContent()) === "Zq", await cell(X, 1).textContent());
await key("Control+z");
await page.waitForTimeout(400);
await from(X, 1);
await key("Shift+ArrowDown");
await key("Control+d");
await page.waitForTimeout(400);
check("Ctrl+D fills down", (await cell(X, 2).textContent()) === (await cell(X, 1).textContent()), await cell(X, 2).textContent());
await key("Control+z");
await page.waitForTimeout(400);
await from(X, 1);
await key("Shift+ArrowDown");
await key("Shift+ArrowDown");
await page.keyboard.type("Fill");
await key("Control+Enter");
await page.waitForTimeout(400);
const filled = [await cell(X, 1).textContent(), await cell(X, 2).textContent(), await cell(X, 3).textContent()];
check("Ctrl+Enter fills the picked cells", filled.every((v) => v === "Fill") && (await picked()) === `${X},1:${X},3`, filled);
await browser.close();
process.exit(bad ? 1 : 0);
