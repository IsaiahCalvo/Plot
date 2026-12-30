// The front-of-set walk: make a new job the way Isaiah does, look at A01
// Cover, A02 Legend and A03 Drawing List, drop cameras and watch the Legend
// follow, type cover facts, hide a Legend row, fold the list onto the Legend,
// Issue with a revision, refresh and reopen. Point it at a dev server whose
// PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/front-of-set-walk.mjs http://127.0.0.1:5894 docs/ui/build-v4/front-of-set
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { chromium } from "playwright";
import { walkContext } from "./lib/oss-walk-kit.mjs";
import { frontFacts, newJob, openTab, panelField, settle, typeTitle } from "./lib/front-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/front-of-set-walk.mjs <base url> <out dir>");
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });

async function walk(ctx, page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await newJob(page, baseUrl, "Lincoln Elementary");
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((tab) => tab.getAttribute("data-sheet-tab")));
  const open = await page.evaluate(() => document.querySelector("[data-desk]")?.getAttribute("data-sheet-id"));
  ctx.report("new-job-has-front", ["A1", "A2", "A3", "B1"].every((id) => tabs.includes(id)) && open === "B1", { tabs, open });

  await openTab(page, "A1");
  let facts = await frontFacts(page);
  ctx.report("cover-empty-hint", facts.kind === "cover" && facts.words.includes("Lincoln Elementary") && facts.hints.length === 1, facts);
  await ctx.shot(page, "cover-new");

  // Title block facts typed once on B01 reach the cover.
  await openTab(page, "B1");
  await typeTitle(page, "B1", "site", "1000 Main Street");
  await typeTitle(page, "B1", "address", "Clifton, NJ 07011");
  await typeTitle(page, "B1", "systemsDescription", "Video Surveillance System");
  await openTab(page, "A1");
  await panelField(page, "front-submittalNumber", "SE-004");
  await panelField(page, "front-basisLine", "Up to Addendum 2");
  facts = await frontFacts(page);
  // Typed once on B01, the site reaches every title block, the cover's too.
  const coverSite = await page.evaluate(() => document.querySelector(".proj-site")?.textContent?.trim() ?? "");
  ctx.report("site-typed-once", coverSite === "1000 Main Street", { coverSite });
  // The set's status prints in the strip of every Sheet.
  await page.selectOption("[data-front-status]", "Submitted");
  await settle(page);
  const stamp = await page.evaluate(() => document.querySelector(".rev-head .record")?.textContent?.trim() ?? "");
  ctx.report("status-in-strip", stamp === "Submitted", { stamp });
  ctx.report("cover-follows-job", ["1000 Main Street", "Clifton, NJ 07011", "Video Surveillance System", "Submittal Number: SE-004", "(Up to Addendum 2)"].every((w) => facts.words.includes(w)) && facts.hints.length === 0, facts);
  await ctx.shot(page, "cover-filled");

  // Bad input: an abbreviation with no code, then a blank submittal number.
  await openTab(page, "A2");
  await panelField(page, "front-abbr-meaning", "End of Line Resistor");
  const refused = await page.evaluate(() => document.querySelector(".pp-field-error, [role=alert], .toast")?.textContent ?? document.body.innerText.match(/Type the code first/)?.[0] ?? "");
  ctx.report("abbr-needs-code", /code first/.test(refused), { refused });
  await panelField(page, "front-abbr-code", "EOL", false);
  await panelField(page, "front-abbr-meaning", "End of Line Resistor");
  facts = await frontFacts(page);
  ctx.report("abbr-added", facts.words.includes("EOL") && facts.words.includes("End of Line Resistor"), { words: facts.words.slice(0, 40) });
  await ctx.shot(page, "legend-before-devices");
  return errors;
}

async function devices(ctx, page) {
  // Drop two cameras on B01 through the Stencil, then the Legend shows Camera.
  const { dropOn } = await import("./lib/front-walk-kit.mjs");
  await openTab(page, "B1");
  const dropped = [await dropOn(page, "block-c", -60, -20), await dropOn(page, "block-c", 60, 30)];
  ctx.report("cameras-dropped", dropped.every(Boolean), { dropped });
  await openTab(page, "A2");
  const facts = await frontFacts(page);
  ctx.report("legend-follows-devices", facts.words.includes("Camera") && facts.words.includes("C"), { words: facts.words.slice(0, 30) });
  await ctx.shot(page, "legend-cameras");
  // Hide the Camera row, then show it again: undo must bring it back too.
  await page.click('[data-front-legend="block-c"]');
  await settle(page);
  const hidden = await frontFacts(page);
  await page.keyboard.press("Control+z");
  await settle(page);
  const back = await frontFacts(page);
  ctx.report("legend-hide-and-undo", hidden.symbols === 0 && back.symbols === 1, { hidden: hidden.symbols, back: back.symbols });
}

async function issue(ctx, page) {
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-dialog]");
  await ctx.shot(page, "issue-dialog");
  await page.fill("[data-print-rev-by]", "IC");
  const download = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
  await page.click("[data-print-confirm]");
  await download;
  await settle(page, 1200);
  const toast = await page.evaluate(() => document.body.innerText.match(/[^\n·]*Rev 0\.pdf/)?.[0] ?? "");
  ctx.report("pdf-named-by-revision", /Lincoln Elementary Rev 0\.pdf/.test(toast), { toast });
  await openTab(page, "A3");
  const facts = await frontFacts(page);
  const ring = await page.evaluate(() => document.querySelectorAll(".front-sheet .fs-ring").length);
  ctx.report("list-has-issue-column", ring >= 2 && facts.words.includes("Revision Number") && facts.words.filter((w) => w === "X").length >= 4 && facts.words.includes("Submittal"), { xs: facts.words.filter((w) => w === "X").length });
  await ctx.shot(page, "drawing-list-issued");
  // Refresh: the record is saved in the PLT.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await openTab(page, "A3").catch(() => {});
  const after = await frontFacts(page);
  ctx.report("refresh-keeps-issue", after.words.filter((w) => w === "X").length === facts.words.filter((w) => w === "X").length, { open: after.kind, before: facts.words.filter((w) => w === "X").length, after: after.words.filter((w) => w === "X").length });
  // A second issue keeps the first PDF beside it in the job folder.
  await page.click('[data-head-menu="share"]');
  await page.click("#print-set");
  await page.waitForSelector("[data-print-dialog]");
  const again = page.waitForEvent("download", { timeout: 60000 }).catch(() => null);
  await page.click("[data-print-confirm]");
  await again;
  await settle(page, 1500);
  const root = process.env.PLOT_JOBS_ROOT;
  const pdfs = root ? (await import("node:fs")).readdirSync(`${root}/Lincoln Elementary`).filter((name) => name.endsWith(".pdf")).sort() : [];
  ctx.report("older-pdf-kept", pdfs.includes("Lincoln Elementary Rev 0.pdf") && pdfs.includes("Lincoln Elementary Rev 1.pdf"), { pdfs });
  await openTab(page, "A1");
  const cover = await frontFacts(page);
  ctx.report("cover-shows-revision", cover.words.includes("Revision 1"), {});
  await ctx.shot(page, "cover-issued");
}

async function combine(ctx, page) {
  await openTab(page, "A2");
  await page.click('[data-front-combine="on"]');
  await settle(page);
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((tab) => tab.getAttribute("data-sheet-tab")));
  const facts = await frontFacts(page);
  ctx.report("combined-list-on-legend", !tabs.includes("A3") && facts.words.includes("Drawing List") && facts.words.includes("Symbols"), { tabs });
  await ctx.shot(page, "legend-combined");
  await page.click('[data-front-combine="off"]');
  await settle(page);
}

const label = "desktop";
const ctx = walkContext({ baseUrl, outDir, label });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const errors = await walk(ctx, page);
await devices(ctx, page);
await issue(ctx, page);
await combine(ctx, page);
ctx.report("no-page-errors", errors.length === 0, { errors });
// Phone width: the cover and the panel still open.
const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
await phone.goto(baseUrl, { waitUntil: "networkidle" });
await phone.waitForTimeout(1500);
await phone.locator("[data-open-path]").first().click();
await phone.waitForSelector("[data-desk='sheet']", { timeout: 20000 });
await phone.waitForTimeout(1000);
const tab = phone.locator('[data-sheet-tab="A1"] >> visible=true');
if (await tab.count()) await tab.first().click();
await phone.waitForTimeout(800);
const phoneFacts = await frontFacts(phone);
ctx.report("phone-front-sheet", ["cover", "legend", "drawingList"].includes(phoneFacts.kind) && phoneFacts.words.length > 0, { kind: phoneFacts.kind });
const wide = await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
ctx.report("phone-no-side-scroll", wide, {});
await phone.screenshot({ path: `${outDir}/phone-front.png` });
await browser.close();
const failed = ctx.results.filter((line) => !line.ok);
console.log(JSON.stringify({ done: true, failed: failed.map((line) => line.check) }));
