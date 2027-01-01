// BUILD-PLAN slice 19 leftovers look, on the built site (npm run site:build, serve dist-site), the
// Sample School: Attached rows on the Drawing List (A03's panel: name a row, attach a PDF, a bad file,
// a PDF picked on the empty row, rename, a blank name, Remove PDF, remove a row, undo, reload), Issue
// with the attached PDF at the end, then "Print this draft" from a draft's page card and from the
// Sheet menu. Saves the issued and draft PDFs in the shots folder for pdftoppm.
//   node scripts/drawing-list-extras-look.mjs <base url> <shots dir> [width height]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { openSheetTab } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/drawing-list-extras-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-extras-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

/** A maker's cut sheet: two letter pages, in the shots folder so the file picker can take it. */
async function cutSheetPdf() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const words of ["Card reader cut sheet", "Door strike cut sheet"]) pdf.addPage([612, 792]).drawText(words, { x: 72, y: 700, size: 22, font });
  const file = path.join(outDir, "Card Reader Cut Sheets.pdf");
  writeFileSync(file, await pdf.save());
  const bad = path.join(outDir, "notes.pdf");
  writeFileSync(bad, "These are notes, not a PDF.");
  return { file, bad };
}

const sheetInSet = () => page.locator('[data-tb-field="sheetInSet"], [data-field="sheetInSet"]').first().textContent().then((t) => t?.trim() ?? "").catch(() => "");
const status = () => page.locator("[data-status-note]").last().innerText().then((t) => t.trim()).catch(() => "");
const paperText = () => page.locator("[data-desk] .paper").first().textContent().then((t) => t ?? "").catch(() => "");
const attachRows = () => page.locator("[data-front-attach] [data-front-attach-remove]").count();
const newName = () => page.locator('[data-pp-edit="front-attach-title"][data-attach-new]').first();

async function typeInto(field, words) {
  await field.click();
  await field.fill(words);
  await field.press("Enter");
  await wait(700);
}

async function openPane(pane) {
  const btn = page.locator(`[data-left-panel="${pane}"]`).first();
  if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
  await wait(300);
}

/** The test site shows an issued PDF over the desk; Close puts the desk back. */
async function closePreview() {
  await page.locator("[data-demo-close]").first().click({ timeout: 15000 }).catch(() => {});
  await wait(400);
}

/** Runs `act`, which should hand the browser a PDF; saves it as `name` and returns its path. */
async function savePdf(act, name) {
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), act()]);
  const to = path.join(outDir, name);
  await download.saveAs(to);
  return { to, suggested: download.suggestedFilename() };
}

async function attachedRowsWalk(pdfs) {
  await openSheetTab(page, "B1");
  const before = await sheetInSet();
  await openSheetTab(page, "A3");
  check((await page.locator('[data-pp-sect="front-attach"]').count()) === 1, "A03's panel has an Attached documents section");
  await shot("panel-empty");

  // A name and Enter adds a row; A03 prints it as Attached, and no count moves.
  await typeInto(newName(), "Manufacturer cut sheets");
  check((await attachRows()) === 1, "Enter on the empty row adds an attachment");
  const paper = await paperText();
  check(paper.includes("Attached") && paper.includes("Manufacturer cut sheets"), "A03 prints the row as Attached");
  await shot("named-row");

  // Attach its PDF; a file that is not a PDF is refused in place.
  await page.locator('[data-front-attach-file="0"]').setInputFiles(pdfs.bad);
  await wait(800);
  const why = await page.locator('[data-front-attach="0"] [data-attach-why]').innerText().catch(() => "");
  check(why.includes("not a PDF"), `a text file is refused ("${why}")`);
  await page.locator('[data-front-attach-file="0"]').setInputFiles(pdfs.file);
  await wait(1200);
  const pdfNote = await page.locator('[data-front-attach="0"] .fp-attach-pdf').innerText().catch(() => "");
  check(pdfNote.includes("2 pages"), `the row names its PDF ("${pdfNote}")`);
  check((await page.locator('[data-front-attach-drop="0"]').count()) === 1, "Remove PDF shows once a PDF is on");
  await shot("pdf-attached");

  // A PDF picked on the empty row adds a row named from the file.
  await page.locator("[data-front-attach-file][data-attach-new]").setInputFiles(pdfs.file);
  await wait(1200);
  check((await attachRows()) === 2, "a PDF picked on the empty row adds a second row");
  const second = await page.locator('[data-pp-edit="front-attach-title"][data-attach-index="1"]').inputValue().catch(() => "");
  check(second === "Card Reader Cut Sheets", `it takes the file's name ("${second}")`);

  // Rename it; a blank name is refused and the row stays.
  await typeInto(page.locator('[data-pp-edit="front-attach-title"][data-attach-index="1"]').first(), "Fire alarm narrative");
  check((await paperText()).includes("Fire alarm narrative"), "a renamed row prints its new name");
  await typeInto(page.locator('[data-pp-edit="front-attach-title"][data-attach-index="1"]').first(), "   ");
  const refused = await page.locator('[data-front-attach="1"] .pp-error').innerText().catch(() => "");
  check((await attachRows()) === 2 && refused.includes("Type a name"), `a blank name is refused in place ("${refused}")`);
  await shot("blank-name");
  await openSheetTab(page, "B1");
  check((await sheetInSet()) === before, `B01 still says "${before}" (${await sheetInSet()})`);
  await openSheetTab(page, "A3");

  // Remove PDF keeps the row; x takes a row off; Ctrl+Z brings it back; a reload keeps them.
  await page.locator('[data-front-attach-drop="1"]').click();
  await wait(700);
  check((await page.locator('[data-front-attach-drop="1"]').count()) === 0 && (await attachRows()) === 2, "Remove PDF keeps the row");
  await page.locator('[data-front-attach-remove="1"]').click();
  await wait(700);
  check((await attachRows()) === 1 && !(await paperText()).includes("Fire alarm narrative"), "x takes the row off A03");
  await page.locator("[data-desk]").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press("Control+z");
  await wait(800);
  check((await attachRows()) === 2, "Ctrl+Z brings the row back");
  await wait(1500);
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await openSheetTab(page, "A3");
  check((await attachRows()) === 2, "after a reload both rows are there");
  await shot("after-reload");
}

/** Issue the whole set: the dialog says the attached PDF goes at the end, and the PDF has its pages. */
async function issueWalk() {
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-dialog]");
  await wait(400);
  const preview = (await page.locator("[data-print-preview]").first().innerText().catch(() => "")).trim();
  check(preview.includes("Then 1 attached PDF, 2 pages."), `Issue says the attached PDF goes at the end ("${preview}")`);
  await shot("issue-dialog");
  const issued = await savePdf(() => page.locator("[data-print-confirm]").first().click(), "issued.pdf");
  await wait(1500);
  check(/attached page/.test(await status()), `the status counts Sheets and attached pages ("${await status()}")`);
  console.log("issued", issued.suggested);
  await shot("issued-preview");
  await closePreview();
  return issued.to;
}

/** A new Section C Sheet taken out of the set, printed alone from its page card and from the Sheet menu. */
async function draftWalk() {
  await openSheetTab(page, "B1");
  const before = await sheetInSet();
  await openPane("sheets");
  await page.locator('[data-add-sheet="C"]').first().click();
  await wait(800);
  const add = page.locator("[data-add-sheet-confirm], .add-sheet [type=submit], [data-sheet-add-go]");
  if (await add.count()) {
    await add.first().click();
    await wait(800);
  }
  const draftId = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  check(draftId.startsWith("C"), `a new Sheet opens in Section C (${draftId})`);
  check((await page.locator("[data-pc-print-draft]").count()) === 0, "a Sheet in the set has no Print this draft");
  await page.locator("[data-pc-in-set]").first().uncheck();
  await wait(700);
  check((await page.locator("[data-pc-print-draft]").count()) === 1, "the draft's page card offers Print this draft");
  await shot("draft-card");
  const fromCard = await savePdf(() => page.locator("[data-pc-print-draft]").first().click(), "draft-card.pdf");
  await wait(1500);
  check(/Draft\.pdf$/.test(fromCard.suggested), `the file says Draft (${fromCard.suggested})`);
  check((await status()).includes("as a draft"), `the status says so ("${await status()}")`);
  check((await sheetInSet()) === "Draft", "it is still a draft");
  await shot("draft-printed");
  await closePreview();

  await page.locator(`[data-sheet-row="${draftId}"] [data-sheet-more]`).first().click();
  await wait(300);
  check((await page.locator('[data-sheet-item="print-draft"]').count()) === 1, "the Sheet menu offers Print this draft");
  await shot("sheet-menu");
  const fromMenu = await savePdf(() => page.locator('[data-sheet-item="print-draft"]').first().click(), "draft-menu.pdf");
  check(fromMenu.suggested === fromCard.suggested, "the menu prints the same file");
  await wait(1200);
  await closePreview();
  await page.locator('[data-sheet-row="B1"] [data-sheet-more]').first().click();
  await wait(300);
  check((await page.locator('[data-sheet-item="print-draft"]').count()) === 0, "a Sheet in the set has no Print this draft in its menu");
  await page.keyboard.press("Escape");
  await openSheetTab(page, "B1");
  check((await sheetInSet()) === before, `B01's count did not move ("${await sheetInSet()}")`);
}

try {
  const pdfs = await cutSheetPdf();
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  if (Number(w) < 700) {
    // Phone width only must not break (AGENTS.md): name a row at desk width, then narrow the window.
    await page.setViewportSize({ width: 1440, height: 900 });
    await openSheetTab(page, "A3");
    await typeInto(newName(), "Manufacturer cut sheets with a long name that wraps");
    await wait(1200);
    await page.setViewportSize({ width: Number(w), height: Number(h) });
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 30000 });
    await wait(1500);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `no sideways scroll at ${w} (${wide}px over)`);
    await shot("phone");
  } else {
    await attachedRowsWalk(pdfs);
    await issueWalk();
    await draftWalk();
  }
} catch (error) {
  failures += 1;
  console.log("FAIL", error.message);
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(" | ")})`);
await browser.close();
console.log(failures ? `${failures} failed` : "all ok");
process.exit(failures ? 1 : 0);
