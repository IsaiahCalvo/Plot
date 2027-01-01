// Slice 6: the Excel round trip on a table read off the model, used on the built test site at 1440 x 900.
//   npm run site:build
//   python3 -m http.server 8742 --directory dist-site
//   node scripts/table-excel-look.mjs http://localhost:8742 <shots dir>
// Exports the Cable Schedule, edits two Locations with the xlsx package as Excel would, imports it,
// undoes it in one step, then makes a clash (typed in Plot and in Excel) and takes Excel's value.
// Also pastes over a gray cell and checks Import on the other tables. Exits 1 when a step fails.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import * as XLSX from "xlsx";
import { gridRows, openSchedule } from "./lib/schedules-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/table-excel-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
let failed = 0;
const report = (step, ok, note = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

const toast = async () => ((await page.locator(".toast").last().textContent().catch(() => "")) ?? "").trim();
const locations = async () => (await gridRows(page)).map((row) => row.Location);

/** Export the open table and return the saved file's path. */
async function exportTable(name) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("[data-export-schedule-xlsx]")]);
  const file = path.join(outDir, name);
  await download.saveAs(file);
  await page.waitForTimeout(500);
  return file;
}

/** Change cells as Excel would: by Cable Tag and header, then save. */
function editBook(file, changes) {
  const book = XLSX.read(readFileSync(file));
  const sheet = book.Sheets[book.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
  const head = rows.findIndex((row) => row.includes("Cable Tag"));
  for (const [tag, header, value] of changes) {
    const row = rows.find((item, at) => at > head && item[rows[head].indexOf("Cable Tag")] === tag);
    row[rows[head].indexOf(header)] = value;
  }
  book.Sheets[book.SheetNames[0]] = XLSX.utils.aoa_to_sheet(rows);
  writeFileSync(file, XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
}

async function importFile(file) {
  await page.setInputFiles("[data-import-schedule-xlsx]", file);
  await page.waitForTimeout(1200);
}

await openSchedule(page, "cable");
report("the Cable Schedule has Import", await page.locator("[data-import-pick]").isVisible());
const start = await gridRows(page);
// Two runs on two Devices whose Location takes typing (gear in a closet prints its closet).
const picks = [];
for (const row of start) if (row["Cable Tag"] && !picks.some((p) => p.From === row.From) && !/MDF|IDF/.test(row.Location) && picks.length < 2) picks.push(row);
report("found two runs to edit", picks.length === 2, picks.map((p) => `${p["Cable Tag"]} (${p.Location})`).join(", "));
await shot(page, "01-cable-before");

const file = await exportTable("cable.xlsx");
editBook(file, [[picks[0]["Cable Tag"], "Location", "Corridor 104"], [picks[1]["Cable Tag"], "Location", "Room 210"]]);
await importFile(file);
const after = await gridRows(page);
const at = (rows, tag) => rows.find((row) => row["Cable Tag"] === tag)?.Location;
report("the import changes those two Locations", at(after, picks[0]["Cable Tag"]) === "Corridor 104" && at(after, picks[1]["Cable Tag"]) === "Room 210", await toast());
const changed = after.filter((row, index) => row.Location !== start[index]?.Location).length;
report("and no other row", changed === after.filter((row) => row.From === picks[0].From || row.From === picks[1].From).length, `${changed} rows`);
await shot(page, "02-cable-imported");

await page.locator('[data-schedule-grid] tbody td[data-x="1"][data-y="0"]').click();
await page.keyboard.press("Control+z");
await page.waitForTimeout(900);
report("one Ctrl+Z takes both back", JSON.stringify(await locations()) === JSON.stringify(start.map((row) => row.Location)));
await page.keyboard.press("Control+y");
await page.waitForTimeout(900);
report("redo puts both back", at(await gridRows(page), picks[0]["Cable Tag"]) === "Corridor 104");

// A clash: export, type in Plot, change the same cell in Excel.
const second = await exportTable("cable-2.xlsx");
const locX = await page.$$eval("[data-schedule-grid] thead td[data-x]", (tds) => tds.findIndex((td) => td.textContent?.trim() === "Location"));
const rowY = (await gridRows(page)).findIndex((row) => row["Cable Tag"] === picks[0]["Cable Tag"]);
await page.locator(`[data-schedule-grid] tbody td[data-x="${locX}"][data-y="${rowY}"]`).click();
await page.keyboard.type("Main Office");
await page.keyboard.press("Enter");
await page.waitForTimeout(900);
editBook(second, [[picks[0]["Cable Tag"], "Location", "Front Hall"], [picks[1]["Cable Tag"], "Location", "Room 211"]]);
await importFile(second);
const dialog = page.locator("[data-schedule-clash-dialog]");
report("a cell changed on both sides stops with the dialog", await dialog.isVisible(), ((await dialog.textContent()) ?? "").replace(/\s+/g, " ").slice(0, 160));
await shot(page, "03-clash");
report("nothing changed yet", at(await gridRows(page), picks[1]["Cable Tag"]) === "Room 210");
await page.click('[data-clash-choice="take-excel"]');
await page.click("[data-clash-apply]");
await page.waitForTimeout(1200);
const settled = await gridRows(page);
report("Keep Excel applies both cells", at(settled, picks[0]["Cable Tag"]) === "Front Hall" && at(settled, picks[1]["Cable Tag"]) === "Room 211", await toast());
await shot(page, "04-clash-taken");

// Paste over Location and the gray Termination Location beside it.
await page.locator(`[data-schedule-grid] tbody td[data-x="${locX}"][data-y="${rowY}"]`).click();
await page.evaluate(() => navigator.clipboard.writeText("Lobby East\tMDF"));
await page.keyboard.press("Control+v");
await page.waitForTimeout(900);
report("a paste over a gray cell says so", /Pasted 1 cell\. 1 was Plot's own value and stayed\./.test(await toast()), await toast());
await shot(page, "05-paste-kept");

for (const [kind, want] of [["access", true], ["av", true], ["bom", false], ["enclosure", false], ["board", false], ["camera", true]]) {
  await openSchedule(page, kind).catch(() => undefined);
  const has = await page.locator("[data-import-pick]").isVisible().catch(() => false);
  report(`${kind}: Import ${want ? "shows" : "is not offered"}`, has === want);
}
report("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
process.exit(failed ? 1 : 0);
