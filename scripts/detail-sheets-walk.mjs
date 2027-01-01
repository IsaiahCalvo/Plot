// The generated detail Sheets walk: the demo job's A1 door and N1 dome drawn
// by the typical generator on L01 and O01, a terminal renamed in the terminal
// editor and the Sheet redrawn, then Issue and the PDF opened and read. Point
// it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/detail-sheets-walk.mjs http://127.0.0.1:5894 docs/ui/build-v3/detail-sheets
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { openPane, openSheetTab, resetTypicalsJob } from "./lib/typicals-walk-kit.mjs";
import { editorFacts, settle } from "./lib/terminal-walk-kit.mjs";
import { pdfFacts } from "./lib/detail-walk-pdf.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/detail-sheets-walk.mjs <base url> <out dir>");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

const columnFacts = (page) =>
  page.evaluate(() => {
    const sheet = document.querySelector(".detail-sheet");
    const gen = [...(sheet?.querySelectorAll("[data-typical-generated]") ?? [])].map((g) => g.getAttribute("data-typical-generated"));
    const words = [...(sheet?.querySelectorAll(".ds-generated text") ?? [])].map((t) => t.textContent);
    return { gen, images: sheet?.querySelectorAll("image").length ?? -1, words, hash: sheet?.querySelector("[data-gen-hash]")?.getAttribute("data-gen-hash") ?? "" };
  });

/** Fold the left panel away (its rail button toggles it) so the whole Sheet shows at 1024 too. */
async function closePane(page) {
  await page.waitForSelector("[data-open-pane]");
  const open = () => page.evaluate(() => document.querySelector("[data-open-pane]")?.getAttribute("data-open-pane") ?? "");
  const before = await open();
  for (let tries = 0; tries < 3 && (await open()); tries += 1) {
    await page.locator(`[data-left-panel="${await open()}"]`).first().evaluate((el) => el.click());
    await page.waitForTimeout(400);
  }
  return { before, after: await open() };
}

async function walk(ctx, page) {
  await openSheetTab(page, "L1");
  const folded = await closePane(page);
  ctx.report("panel-folds", folded.after === "", folded);
  await page.keyboard.press("Control+0").catch(() => {});
  await page.waitForTimeout(500);
  let facts = await columnFacts(page);
  ctx.report("l01-generated-a1", facts.gen.includes("demo-typical-a1") && facts.images === 0 && facts.words.includes("RS-485 A"), { gen: facts.gen, images: facts.images });
  await ctx.shot(page, "l01-generated");
  await openSheetTab(page, "O1");
  await closePane(page);
  const camera = await columnFacts(page);
  ctx.report("o01-generated-n1", camera.gen.includes("demo-typical-n1") && camera.images === 0, { gen: camera.gen });
  await ctx.shot(page, "o01-generated");

  // Rename the reader's first terminal in the terminal editor; L01 redraws with it.
  await openPane(page, "typicals");
  await page.click('[data-ty-open="demo-typical-a1"]');
  await page.waitForTimeout(300);
  await page.click('[data-ty-terminals="CR"]');
  await page.waitForSelector("[data-terminal-editor] .te-dialog");
  const before = await editorFacts(page);
  const first = before.names[0];
  await page.locator("[data-terminal-editor] .te-terminals [data-te-key^='name:']").first().click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("VIN 24");
  await page.keyboard.press("Enter");
  await settle(page, 300);
  await ctx.shot(page, "terminal-renamed");
  await page.locator("[data-terminal-editor] button", { hasText: "Done" }).click();
  await page.waitForTimeout(300);
  await ctx.shot(page, "typicals-panel-drawing");
  await openSheetTab(page, "L1");
  await closePane(page);
  facts = await columnFacts(page);
  ctx.report("l01-follows-terminal-edit", facts.words.includes("VIN 24"), { first, hasOld: facts.words.includes(first) });
  await ctx.shot(page, "l01-after-edit");

  // Issue: the dialog, the download, and the PDF read back.
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-dialog]");
  await ctx.shot(page, "issue-dialog");
  const download = page.waitForEvent("download", { timeout: 60_000 });
  await page.click("[data-print-confirm]");
  const file = path.join(outDir, `.${ctx.label}-issued.pdf`);
  await (await download).saveAs(file);
  const pdf = await pdfFacts(file, path.join(outDir, `${ctx.label}-pdf`));
  const doors = pdf.pages.find((p) => p.text.includes("Door Type A1"));
  const cams = pdf.pages.find((p) => p.text.includes("Camera Type N1"));
  ctx.report("pdf-doors-vector", Boolean(doors && doors.images === 0 && doors.text.includes("VIN 24") && doors.text.includes("To Access Control Panel")), { images: doors?.images });
  ctx.report("pdf-cameras-vector", Boolean(cams && cams.images === 0 && cams.text.includes("To PoE Switch")), { images: cams?.images });
  ctx.report("pdf-embeds-fonts", pdf.fonts.some((f) => f.startsWith("Carlito")) && pdf.fonts.some((f) => f.startsWith("LiberationSans")), { fonts: pdf.fonts });
}

for (const [width, height] of [[1440, 900], [1024, 768]]) {
  const ctx = walkContext({ baseUrl, outDir, label: `desk-${width}` });
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  await resetTypicalsJob(baseUrl);
  await openJob(page, baseUrl);
  try {
    await walk(ctx, page);
  } catch (error) {
    ctx.report("threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}
await browser.close();
const failed = all.filter((line) => !line.ok);
writeFileSync(path.join(outDir, "walk.json"), JSON.stringify(all, null, 1));
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
