// The match lines walk: match lines, door numbers and room numbers on floor
// plan Sheets, used the way Isaiah would at 1440 wide, then on a 390 phone.
// Draw a match line on B01 pointing at B02, rename B02, move it to another
// Section, turn the line 90°, click its label, number a door and a room,
// undo and redo, refresh and reopen, issue the PDF and render its B01 page,
// and try to break it (empty and long numbers, deleting the target Sheet).
// Point it at a dev server whose PLOT_JOBS_ROOT is a fresh temp folder (never
// a real jobs folder); it writes the job itself (`scripts/match-lines-job.ts`):
//   node scripts/match-lines-walk.mjs http://127.0.0.1:6417 docs/ui/build-v4/floor-plans/match-lines
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { clickPaper, labelTexts, matchLines, openSheet, readJob, resetMatchJob, sheetOf, waitForJob } from "./lib/match-lines-kit.mjs";
import { checkDraw, checkRename, checkRenumber, checkRotate } from "./lib/match-lines-draw.mjs";
import { checkDeleteTarget, checkGoto } from "./lib/match-lines-goto.mjs";
import { checkDoorNumber, checkRoomNumber } from "./lib/match-lines-numbers.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error("Usage: node scripts/match-lines-walk.mjs <base url> <out dir>");
}

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const { width, height, ...rest } = view;
  const context = await browser.newContext({ viewport: { width, height }, ...rest });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  const file = await resetMatchJob(baseUrl);
  await openJob(page, baseUrl);
  try {
    await run(ctx, page, file);
  } catch (error) {
    ctx.report(`${label}-threw`, false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

/** Refresh, reopen the job, and see the match line, the door tag and the room number come back. */
async function checkReopen(ctx, page, file) {
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet'], [data-open-path]");
  if (await page.$("[data-open-path]")) await page.click("[data-open-path]");
  await page.waitForSelector("[data-desk='sheet']");
  await openSheet(page, "B1");
  const facts = await page.evaluate(() => ({
    tag: document.querySelector(".door-tag text")?.textContent ?? null,
    room: [...document.querySelectorAll(".zone-tag text")].map((n) => n.textContent),
  }));
  const labels = await labelTexts(page);
  ctx.report("reopen-keeps-everything", labels.length === 2 && labels.every((t) => t.endsWith("SEE B02")) && facts.tag === "104A" && facts.room[1] === "104", { labels, ...facts, saved: matchLines(readJob(file)).length });
  await ctx.shot(page, "reopened");
}

/** Issue the whole set and render the B01 page, as the GC gets it. */
async function checkIssue(ctx, page, file) {
  await page.keyboard.press("Escape");
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-dialog]");
  await page.click("[data-print-confirm]");
  const folder = path.dirname(file);
  const until = Date.now() + 30_000;
  let pdf = null;
  while (!pdf && Date.now() < until) {
    await page.waitForTimeout(500);
    pdf = readdirSync(folder).filter((name) => name.endsWith(".pdf")).map((name) => path.join(folder, name)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] ?? null;
  }
  ctx.report("issue-writes-pdf", Boolean(pdf), { pdf });
  if (!pdf) return;
  // One label, printed once as Schneider does; the em dash prints as itself.
  const text = execFileSync("pdftotext", ["-f", "1", "-l", "1", "-raw", pdf, "-"]).toString("utf8");
  const labels = text.match(/MATCH\s+LINE\s+—\s+SEE\s+B02/g) ?? [];
  ctx.report("pdf-has-label-door-and-room", labels.length === 1 && /^104A$/m.test(text) && /^104$/m.test(text), { labels: labels.length });
  const out = path.join(outDir, `${ctx.label}-issued-b01`);
  execFileSync("pdftoppm", ["-r", "100", "-f", "1", "-l", "1", "-png", "-singlefile", pdf, out]);
  execFileSync("pdftoppm", ["-r", "400", "-f", "1", "-l", "1", "-png", "-singlefile", "-x", "200", "-y", "6000", "-W", "2400", "-H", "1800", pdf, `${out}-room`]);
  execFileSync("pdftoppm", ["-r", "400", "-f", "1", "-l", "1", "-png", "-singlefile", "-x", "4400", "-y", "1000", "-W", "1200", "-H", "1400", pdf, `${out}-label`]);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page, file) => {
  await checkDraw(ctx, page, file);
  await checkRename(ctx, page, file);
  await checkRenumber(ctx, page, file);
  await checkRotate(ctx, page, file);
  await checkGoto(ctx, page, file);
  await checkDeleteTarget(ctx, page, file);
  await openSheet(page, "B1");
  await checkDoorNumber(ctx, page, file);
  await checkRoomNumber(ctx, page, file);
  await checkReopen(ctx, page, file);
  await checkIssue(ctx, page, file);
});

await pass("phone-390", { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page, file) => {
  await openSheet(page, "B1");
  await ctx.shot(page, "sheet");
  // The phone's Annotate menu is the same dock; arm Match line from the command line instead.
  await page.keyboard.type("ml");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const armed = await page.evaluate(() => document.querySelector("[data-desk]")?.getAttribute("data-tool"));
  ctx.report("phone-arms-match-line", armed === "matchline", { armed });
  await clickPaper(page, 12, 3);
  await clickPaper(page, 12, 20);
  const job = await waitForJob(file, (j) => matchLines(j).length === 1);
  ctx.report("phone-draws-match-line", matchLines(job)[0]?.geom.targetSheetId === "B2" && (await labelTexts(page)).length === 2, { labels: await labelTexts(page) });
  await ctx.shot(page, "drawn");
  await page.keyboard.press("Escape");
  await clickPaper(page, 4.05, 17.75);
  ctx.report("phone-picks-door", Boolean(sheetOf(readJob(file), "B1")) && Boolean(await page.$('.opening-mark.is-selected')));
  await ctx.shot(page, "door-picked");
});

await browser.close();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.map((line) => `${line.label}:${line.check}`) }));
process.exitCode = failed.length ? 1 : 0;
