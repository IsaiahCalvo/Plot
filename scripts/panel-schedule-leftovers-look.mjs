// Slices 11 and 12 leftovers on the built test site at 1440 x 900, the Sample School:
// the Termination Schedule in the docked grid (move a door by Port and by Position, the
// refusals, Use Plot's port, Ctrl+Z, reload, Excel out and back in), Patching's print
// columns, and Excel in each table's print order (Patching and the Cable Schedule).
//   npm run site:build
//   python3 -m http.server 8731 --directory dist-site
//   node scripts/panel-schedule-leftovers-look.mjs http://localhost:8731 <shots dir>
// Exits 1 when a step fails.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import * as XLSX from "xlsx";
import { gridRows, openSchedule, typeInto } from "./lib/schedules-walk-kit.mjs";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/panel-schedule-leftovers-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
let failed = 0;
const report = (step, ok, note = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const status = async () => ((await page.locator(".toast").last().textContent().catch(() => "")) ?? "").trim();
const row = async (door) => (await gridRows(page)).find((one) => one.Door === door) ?? {};
const portOf = async (door) => { const r = await row(door); return `${r.Position} ${r.Port}`; };
const pins = async () => Object.keys((await jobs(page))[SCHOOL]?.overrides ?? {}).filter((key) => key.includes("/port"));
const cellClass = (door, header) => page.evaluate(([d, h]) => {
  const grid = document.querySelector("[data-schedule-grid]");
  const heads = [...grid.querySelectorAll("thead td")];
  const x = heads.find((td) => td.textContent.trim() === h)?.dataset.x;
  const dx = heads.find((td) => td.textContent.trim() === "Door")?.dataset.x;
  const tr = [...grid.querySelectorAll("tbody tr")].find((one) => one.querySelector(`td[data-x="${dx}"]`)?.textContent.trim() === d);
  return tr?.querySelector(`td[data-x="${x}"]`)?.className ?? "";
}, [door, header]);
async function exportTable(name) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("[data-export-schedule-xlsx]")]);
  const file = path.join(outDir, name);
  await download.saveAs(file);
  await wait(400);
  return file;
}
const sheetRows = (file) => XLSX.utils.sheet_to_json(XLSX.read(readFileSync(file)).Sheets[XLSX.read(readFileSync(file)).SheetNames[0]], { header: 1, defval: "", raw: false });

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);

  // 1. The Termination Schedule opens in the dock, H02's rows under ACP-1-01.
  await openSchedule(page, "termination");
  const rows = await gridRows(page);
  report("the Termination Schedule lists the six doors on ACP-1-01", rows.filter((r) => r.Door).length === 6 && rows.every((r) => !r.Door || r.Panel === "ACP-1-01"), rows.map((r) => `${r.Door}:${r.Position}${r.Port}`).join(", "));
  report("Exterior door 1 starts on A, Reader 2", (await portOf("Exterior door 1")) === "A Reader 2");
  await shot("termination-open");

  // 2. Type a Port: the door moves, Plot moves CR-1-03 off it, the cell wears the hand-set tint.
  await typeInto(page, "Port", "Door", "Exterior door 1", "Reader 1");
  await wait(600);
  report("typing Reader 1 moves the door", (await portOf("Exterior door 1")) === "A Reader 1", await portOf("Exterior door 1"));
  report("Plot moves the door it displaced to the freed port", (await portOf("Corridor door")) === "A Reader 2", await portOf("Corridor door"));
  report("the Port and Position cells show they are set by hand", /is-override/.test(await cellClass("Exterior door 1", "Port")) && /is-override/.test(await cellClass("Exterior door 1", "Position")));
  report("one port pick is stored", (await pins()).length === 1, (await pins()).join(", "));
  await shot("port-typed");

  // 3. Try to break it: a port the board lacks, a board the panel lacks, a word with no number.
  await typeInto(page, "Port", "Door", "Exterior door 1", "Reader 3");
  report("Reader 3 is refused in the panel's words", /Board A is an LP1502\. It has Reader 1 and Reader 2\./.test(await status()), await status());
  report("the refused cell goes back", (await portOf("Exterior door 1")) === "A Reader 1", await portOf("Exterior door 1"));
  await typeInto(page, "Position", "Door", "Exterior door 1", "Z");
  report("board Z is refused", /ACP-1-01 has boards A, B and C/.test(await status()), await status());
  await shot("refused");
  await typeInto(page, "Position", "Door", "Exterior door 2", "c");
  report("a lowercase Position moves the door to board C", (await portOf("Exterior door 2")).startsWith("C "), await portOf("Exterior door 2"));

  // 4. Right-click: Use Plot's port; Ctrl+Z brings the pick back.
  const port = (await (await page.evaluateHandle(() => {
    const grid = document.querySelector("[data-schedule-grid]");
    const heads = [...grid.querySelectorAll("thead td")];
    const x = heads.find((td) => td.textContent.trim() === "Port").dataset.x;
    const dx = heads.find((td) => td.textContent.trim() === "Door").dataset.x;
    return [...grid.querySelectorAll("tbody tr")].find((tr) => tr.querySelector(`td[data-x="${dx}"]`)?.textContent.trim() === "Exterior door 1").querySelector(`td[data-x="${x}"]`);
  })).asElement());
  // The selection bar floats over the picked row, so the right-click goes to the cell itself.
  const box = await port.boundingBox();
  await port.dispatchEvent("contextmenu", { button: 2, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, bubbles: true });
  await wait(300);
  await shot("use-plots-port-menu");
  await page.locator("text=Use Plot's port").first().click();
  await wait(800);
  report("Use Plot's port puts Exterior door 1 back on Reader 2", (await portOf("Exterior door 1")) === "A Reader 2", await portOf("Exterior door 1"));
  await page.locator("[data-viewport]").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Control+z");
  await wait(900);
  report("Ctrl+Z brings the pick back", (await portOf("Exterior door 1")) === "A Reader 1", await portOf("Exterior door 1"));

  // 5. Reload keeps both picks.
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSchedule(page, "termination");
  report("after reload the picks hold", (await portOf("Exterior door 1")) === "A Reader 1" && (await portOf("Exterior door 2")).startsWith("C "), `${await portOf("Exterior door 1")}, ${await portOf("Exterior door 2")}`);

  // 6. Excel out and back in: Position and Port changed on one row make one move.
  const file = await exportTable("termination.xlsx");
  const book = sheetRows(file);
  const head = book.findIndex((r) => r.includes("Door"));
  report("the export has the printed columns", book[head].join("|") === "Position|Board|Door|Port|Typical|Cables|Lock Power", book[head].join("|"));
  const at = book.findIndex((r) => r[book[head].indexOf("Door")] === "Main Entry");
  book[at][book[head].indexOf("Position")] = "B";
  book[at][book[head].indexOf("Port")] = "Reader 1";
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(book), "Termination Schedule");
  writeFileSync(file, XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  await page.setInputFiles("[data-import-schedule-xlsx]", file);
  await wait(1500);
  report("the import moves Main Entry to B, Reader 1", (await portOf("Main Entry")) === "B Reader 1", `${await portOf("Main Entry")} · ${await status()}`);
  await shot("imported");

  // 7. H02 prints the moves; I01 is the Access schedule.
  await openSheetTab(page, "H2");
  await wait(1200);
  await shot("h02");

  // 8. Patching: pick columns and an order in the Print control; D01 and the Excel follow.
  await openSchedule(page, "patching");
  if (!(await page.locator(".sc-print[open]").count())) await page.locator(".sc-print > summary").click();
  await wait(300);
  report("Patching's Print lists its columns", (await page.locator("[data-print-col]").count()) === 11);
  report("Tag can't be turned off", await page.locator('[data-print-col="tag"]').isDisabled());
  for (const key of ["description", "vlan", "subnetMask", "gateway"]) {
    await page.locator(`[data-print-col="${key}"]`).uncheck();
    await wait(500);
  }
  for (let i = 0; i < 3; i += 1) { await page.locator('[data-print-up="ip"]').click(); await wait(500); }
  await page.locator("[data-print-sort]").selectOption("ip");
  await wait(600);
  await shot("patching-print");
  const pxls = sheetRows(await exportTable("patching.xlsx"));
  report("Patching's Excel: printed columns in print order, the rest after", pxls[0].join("|") === "Tag|Sheet|Location|Switch|IP|Switch port|Patch-panel port|MAC|Description|VLAN|Subnet mask|Gateway", pxls[0].join("|"));
  if (!(await page.locator(".sc-print[open]").count())) await page.locator(".sc-print > summary").click();
  await wait(300);
  await page.locator("[data-put-schedule-sheets]").first().click();
  await wait(1500);
  const heads = await page.locator(".patching-sheet-table text[font-weight='700']").allTextContents();
  report("D01 prints the chosen columns", heads.slice(1, 8).join("|") === "Tag|Location|Switch|IP|Switch port|Patch-panel port|MAC", heads.join("|"));
  await shot("d01");

  // 9. The Cable Schedule's Excel follows its print order too.
  await openSchedule(page, "cable");
  if (!(await page.locator(".sc-print[open]").count())) await page.locator(".sc-print > summary").click();
  await wait(300);
  await page.locator('[data-print-col="type"]').uncheck();
  await wait(600);
  const cxls = sheetRows(await exportTable("cable.xlsx"));
  const ch = cxls.find((r) => r.includes("Cable Tag"));
  report("the Cable Schedule's Excel puts Cable Type after the printed columns", ch.at(-1) === "Cable Type" && ch[0] === "Cable Tag", ch.join("|"));

  report("no page errors", errors.length === 0, errors.join(" | "));
} catch (error) {
  failed += 1;
  console.log("FAIL", error instanceof Error ? error.message : error);
  await shot("crash").catch(() => {});
}
await browser.close();
process.exit(failed ? 1 : 0);
