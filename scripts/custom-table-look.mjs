// BUILD-PLAN slice 17 look: a table he makes himself, on the built site (npm run site:build, serve
// dist-site), the Sample School. Add Sheet "A table you make yourself" in Section G, an empty table,
// a 300-row paste from Excel whose header row names the columns, undo and redo, a repeated column
// name, rename, add and move a column, type in the blank last row, take a row out, Print's columns
// and sort, reload, the Sheets it runs on to, a split view pane, Export, an Excel edit and Import.
// Saves the job as <shots dir>/custom-table.plt so `plot job issue` can print it for pdftoppm.
//   node scripts/custom-table-look.mjs <base url> <shots dir> [width height]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import * as XLSX from "xlsx";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/custom-table-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, acceptDownloads: true });
await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
let failures = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-custom-table-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const toast = async () => ((await page.locator(".toast").last().textContent().catch(() => "")) ?? "").trim();
/** The toast once it says what we wait for (a save first says nothing, then the step's words), or what it says after 4 s. */
async function toastFor(re) {
  for (let i = 0; i < 20; i += 1) {
    const said = await toast();
    if (re.test(said)) return said;
    await wait(200);
  }
  return toast();
}
const KIND = "custom:t1";
const card = `[data-schedule="${KIND}"]`;
const headers = () => page.locator(`${card} [data-schedule-grid] thead td[data-x]`).allInnerTexts().then((all) => all.map((t) => t.trim()).filter(Boolean));
const rowCount = () => page.locator(`${card} [data-schedule-grid] tbody tr`).count();
const table = async () => (await jobs(page))[SCHOOL]?.sections.flatMap((s) => s.sheets).find((s) => s.customTable?.id === "t1")?.customTable;
const pages = async () => (await jobs(page))[SCHOOL]?.sections.flatMap((s) => s.sheets).filter((s) => s.customTable?.id === "t1" || s.customPage?.table === "t1").map((s) => s.id) ?? [];
const cell = (x, y) => page.locator(`${card} [data-schedule-grid] tbody td[data-x="${x}"][data-y="${y}"]`);
const OWNER = ["Tag\tDescription\tLocation\tQty\tFurnished by", ...Array.from({ length: 300 }, (_, i) => `OE-${i + 1}\tOwner TV ${i + 1}\tRoom ${100 + (i % 40)}\t${(i % 4) + 1}\tOwner`)].join("\n");

/** Phone width must not break (AGENTS.md): make the table at desk width, then narrow, reload and look. */
async function phoneLook() {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await addTable("Owner Equipment");
  await cell(0, 0).click();
  await page.evaluate((text) => navigator.clipboard.writeText(text), OWNER);
  await page.keyboard.press("Control+v");
  await wait(1500);
  await page.setViewportSize({ width: Number(w), height: Number(h) });
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const shown = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  check(shown.startsWith("G"), `the phone opens on the table's Sheet (${shown})`);
  check((await page.locator("[data-custom-table-sheet]").count()) === 1, "the table draws on the phone's paper");
  await shot("phone");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(wide <= 0, `no sideways scroll at ${w} (${wide}px over)`);
}

async function addTable(name) {
  await page.locator('[data-left-panel="sheets"]').first().click();
  await wait(400);
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", "table");
  await page.selectOption("[data-add-section]", "G");
  await wait(200);
  check(await page.locator("[data-add-floor]").isHidden(), "the floor field hides for a table");
  check(await page.locator("[data-add-table-hint]").isVisible(), "a line says what happens next");
  await shot("add-card");
  await page.fill("[data-add-name]", name);
  await page.keyboard.press("Enter");
  await page.waitForSelector(card, { timeout: 8000 });
  await wait(800);
}

try {
  if (Number(w) < 700) {
    await phoneLook();
    throw Object.assign(new Error("phone done"), { done: true });
  }
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await addTable("Owner Equipment");
  const sheetId = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  check(sheetId.startsWith("G"), `the table's Sheet opens in Section G (${sheetId})`);
  check((await headers()).join(",") === "Item,Description,Location,Notes", `it starts with four columns (${(await headers()).join(", ")})`);
  check((await rowCount()) === 1, "an empty table shows one blank row to type in");
  check((await page.locator("[data-custom-table-sheet] text").allTextContents()).includes("No rows yet."), "the paper says No rows yet.");
  check((await page.locator(`[data-open-schedule="${KIND}"] .sc-card-sub`).textContent().catch(() => ""))?.includes("Your table") ?? false, "the Schedules pane lists it as Your table");
  await shot("empty");

  // A 300-row paste from Excel whose first row names the columns.
  await cell(0, 0).click();
  await page.evaluate((text) => navigator.clipboard.writeText(text), OWNER);
  await page.keyboard.press("Control+v");
  await wait(1500);
  const pastedSaid = await toastFor(/^The first row named/);
  check(/^The first row named the 5 columns\. Pasted 300 rows\./.test(pastedSaid), `the paste says what it did (${pastedSaid})`);
  check((await headers()).join(",") === "Tag,Description,Location,Qty,Furnished by", `the header row named the columns (${(await headers()).join(", ")})`);
  check((await table())?.rows.length === 300, "300 rows saved");
  const many = await pages();
  check(many.length >= 2, `it runs on to more Sheets (${many.join(", ")})`);
  await shot("pasted");
  await page.keyboard.press("Control+z");
  await wait(1000);
  check((await table())?.rows.length === 0 && (await pages()).length === 1, "one Ctrl+Z takes the whole paste back");
  await page.keyboard.press("Control+y");
  await wait(1000);
  check((await table())?.rows.length === 300 && (await pages()).length === many.length, "Ctrl+Y puts it back");

  // The Columns control: a repeated name is refused, then rename, add and move.
  const openColumns = async () => {
    if (!(await page.locator(`${card} [data-ct-cols][open]`).count())) await page.locator(`${card} [data-ct-cols] > summary`).click();
    await wait(250);
  };
  await openColumns();
  const fifth = page.locator(`${card} [data-ct-col]`).nth(4);
  await fifth.fill("Tag");
  await fifth.press("Enter");
  await wait(700);
  check(/already a column called Tag/.test(await toast()), `a repeated column name is refused (${await toast()})`);
  await openColumns();
  await page.locator(`${card} [data-ct-col]`).nth(4).fill("Supplied by");
  await page.locator(`${card} [data-ct-col]`).nth(4).press("Enter");
  await wait(700);
  await openColumns();
  await page.locator(`${card} [data-ct-add]`).click();
  await wait(700);
  await openColumns();
  await page.locator(`${card} [data-ct-up]`).nth(2).click();
  await wait(700);
  await shot("columns");
  check((await headers()).join(",") === "Tag,Description,Qty,Location,Supplied by,Column 6", `rename, add and move (${(await headers()).join(", ")})`);
  await page.keyboard.press("Escape");
  await wait(300);

  // Type in the blank last row; take a row out from the row menu.
  await page.locator(`${card} .sc-wrap`).evaluate((node) => node.scrollTo(0, node.scrollHeight));
  await wait(300);
  await cell(1, 300).dblclick();
  await page.keyboard.type("Piano");
  await page.keyboard.press("Enter");
  await wait(1000);
  check((await table())?.rows.length === 301 && (await table())?.rows[300][1] === "Piano", "typing in the blank last row adds a row");
  await cell(1, 0).click({ button: "right" });
  await wait(400);
  await shot("row-menu");
  await page.locator(".canvas-menu").getByText("Take this row out").first().click();
  await wait(900);
  check((await table())?.rows[0][0] === "OE-2" && (await table())?.rows.length === 300, "Take this row out drops row 1");

  // Print: a column off paper and a sort, saved in the job.
  await page.locator(`${card} [data-sc-print] > summary`).click();
  await wait(300);
  await shot("print");
  await page.locator(`${card} [data-print-col]`).nth(5).uncheck();
  await wait(800);
  await page.locator(`${card} [data-print-sort]`).selectOption({ label: "Location" });
  await wait(1000);
  const view = (await jobs(page))[SCHOOL]?.tableViews?.[KIND];
  check(view?.sort?.col && view.printColumns?.length === 5, `Print keeps five columns and a sort (${JSON.stringify(view)})`);
  await page.keyboard.press("Escape");

  // Reload: the table, its pages and its Print view come back.
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await table())?.rows.length === 300, "the table survives a reload");
  const after = await pages();
  await page.locator(`[data-sheet-tabs] [data-open-sheet="${after[0]}"]`).first().click().catch(() => {});
  await wait(900);
  const band = await page.locator("[data-custom-table-sheet] text").allTextContents();
  check(band.includes("Owner Equipment") && band.includes("Tag") && !band.includes("Column 6"), "its Sheet prints the title band and the printed columns");
  await shot("sheet-1");
  await page.locator(`[data-sheet-tabs] [data-open-sheet="${after[1]}"]`).first().click().catch(() => {});
  await wait(900);
  check((await page.locator("[data-custom-table-sheet] text").allTextContents()).includes("Owner Equipment (continued)"), "the next Sheet says (continued) and repeats the header");
  await shot("sheet-2");
  await page.locator(`[data-custom-table-sheet] [data-open-row]`).first().dblclick({ force: true }).catch(() => {});
  await wait(1000);
  check((await page.locator(card).count()) === 1, "a double-click on the table opens it in the grid");

  // Split view: the table in a pane.
  await page.locator(`${card} .sc-more > summary`).click();
  await page.locator(`${card} [data-schedule-to-pane]`).click();
  await wait(1500);
  check((await page.locator(`.split-pane [data-schedule-grid="${KIND}"], [data-pane] [data-schedule-grid="${KIND}"]`).count()) >= 1, "Open in a pane shows the table in split view");
  await shot("split");
  // Back in the dock, from the Schedules pane's card.
  await page.locator('[data-left-panel="schedules"]').first().click();
  await wait(400);
  await page.locator(`[data-open-schedule="${KIND}"]`).first().click();
  await page.waitForSelector(card);
  await wait(600);

  // Excel round trip: export, change one cell, import.
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator(`${card} [data-export-schedule-xlsx]`).first().click()]);
  const file = path.join(outDir, "owner-equipment.xlsx");
  await download.saveAs(file);
  const book = XLSX.read(readFileSync(file));
  const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, defval: "", raw: false });
  check(rows[0].join(",") === "Tag,Description,Qty,Location,Supplied by,Column 6" && rows.length === 301, "Export writes every column and row");
  rows[1][1] = "Owner projector";
  book.Sheets[book.SheetNames[0]] = XLSX.utils.aoa_to_sheet(rows);
  writeFileSync(file, XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
  await page.locator(`${card} [data-import-schedule-xlsx]`).setInputFiles(file);
  await wait(1500);
  check(/Changed 1 cell on 1 row/.test(await toast()) && (await table())?.rows[0][1] === "Owner projector", `Import brings the one change in (${await toast()})`);
  await shot("imported");
  writeFileSync(path.join(outDir, "custom-table.plt"), JSON.stringify((await jobs(page))[SCHOOL]));
  check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
} catch (error) {
  if (!error.done) {
    failures += 1;
    console.log("FAIL", error.message);
    await shot("error").catch(() => {});
  }
} finally {
  await browser.close();
}
console.log(failures === 0 ? "custom-table-look: all ok" : `custom-table-look: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
