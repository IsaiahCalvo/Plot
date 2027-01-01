// The school systems walk (LENS, paging, clocks): open a school job, drop a
// strobe from the Blocks panel, open Issue and read its LENS, paging and clock
// lines, seed the three risers from the Add a Sheet card, open the LENS,
// paging zone and clock schedules, and look at it all at 1440 and at phone
// width. Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder
// holding the job (docs/ui/build-v4/SYSTEMS-LENS-PAGING-CLOCK.md):
//   node scripts/systems-walk.mjs http://127.0.0.1:5947 "School/Maple Elementary.plt" <out dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [baseUrl, job, outDir] = process.argv.slice(2);
if (!baseUrl || !job || !outDir) throw new Error("Usage: node scripts/systems-walk.mjs <base url> <job> <out dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const results = [];
const report = (check, ok, detail = {}) => {
  results.push({ check, ok });
  console.log(JSON.stringify({ check, ok, ...detail }));
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const open = async (page) => {
  await page.goto(`${baseUrl}/?plot=${encodeURIComponent(job)}`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20_000 });
  await page.waitForTimeout(700);
};
const esc = async (page) => {
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
};

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => report("page-error", false, { error: error.message }));
await open(page);
await page.click('[data-sheet-tab="B1"]').catch(() => {});
await page.waitForTimeout(600);
await page.keyboard.press("Shift+1");
await page.waitForTimeout(500);
await shot(page, "01-plan-1440");
const tags = await page.evaluate(() => [...document.querySelectorAll(".device-mark")].map((el) => (el.getAttribute("aria-label") ?? "").split(",")[0]));
report("plan-shows-lens-tags", ["LENS-1-01", "LDB-1-03", "ST-E-1-06", "EXP-1-01", "MC-1-01", "CWG-1-01"].every((t) => tags.includes(t)), { count: tags.length });

// Drop one more exterior strobe from the Blocks panel: search, arm the tile, click the plan.
const search = page.locator("[data-stencil-search]:visible").first();
if (await search.count()) {
  await search.fill("exterior strobe");
  await page.waitForTimeout(300);
  const tile = page.locator('.tile[data-block-id="block-st-e"]:visible').first();
  report("strobe-tile-found", (await tile.count()) > 0, { label: await tile.getAttribute("aria-label").catch(() => null) });
  await tile.click().catch(() => {});
  const plan = await page.locator("[data-desk='sheet']").boundingBox();
  if (plan) await page.mouse.click(plan.x + plan.width * 0.62, plan.y + plan.height * 0.55);
  await page.waitForTimeout(800);
  await esc(page);
  const after = await page.evaluate(() => [...document.querySelectorAll(".device-mark")].map((el) => (el.getAttribute("aria-label") ?? "").split(",")[0]));
  report("strobe-dropped", after.includes("ST-E-1-07"), { added: after.filter((t) => !tags.includes(t)) });
  await shot(page, "02-strobe-dropped");
}

// Issue: the LENS, paging and clock lines sit beside the set's own checks.
await page.keyboard.press("Control+p");
await page.waitForTimeout(800);
const issue = await page.evaluate(() => document.body.innerText);
report("issue-lists-lens", /LENS/.test(issue), {});
report("issue-lists-clocks", /Clocks \(note\)/.test(issue), {});
console.log(JSON.stringify({ issueLines: issue.split("\n").filter((l) => /^(LENS|Paging|Clocks)/.test(l)) }));
await shot(page, "03-issue");
await esc(page);

// Seed each riser from the Add a Sheet card.
for (const [kind, title, word] of [["lens", "LENS IP Riser", "Police: InformaCast 911"], ["paging", "Paging Riser", "Zone 1 Halls"], ["clock", "Clock Riser", "Wireless clocks, floor 1"]]) {
  await esc(page);
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", kind);
  report(`${kind}-placeholder`, (await page.getAttribute("[data-add-name]", "placeholder")) !== "", {});
  await page.click("[data-add-sheet-card] button[type=submit]");
  await page.waitForTimeout(1200);
  await page.keyboard.press("Shift+1");
  await page.waitForTimeout(600);
  const words = await page.evaluate(() => [...document.querySelectorAll(".shape-text-body")].map((el) => el.textContent ?? ""));
  report(`${kind}-riser`, words.some((w) => w.includes(title.toUpperCase())) && words.some((w) => w.includes(word)), { boxes: words.length });
  await shot(page, `04-riser-${kind}`);
}

// The schedules.
await esc(page);
await page.click('[data-left-panel="schedules"]').catch(() => {});
await page.waitForTimeout(500);
for (const kind of ["lens", "zones", "amps", "clocks"]) {
  await esc(page);
  if (!(await page.locator('[data-left-pane="schedules"]').isVisible().catch(() => false))) {
    await page.click('[data-left-panel="schedules"]').catch(() => {});
    await page.waitForTimeout(400);
  }
  const card = page.locator(`[data-open-schedule="${kind}"]`).first();
  const has = (await card.count()) > 0;
  if (has) await card.click().catch(() => {});
  await page.waitForTimeout(600);
  const dock = await page.locator(`[data-schedule="${kind}"]`).count();
  report(`schedule-${kind}`, dock > 0, { card: has });
  await shot(page, `05-schedule-${kind}`);
}

await esc(page);
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
report("phone-no-sideways-scroll", overflow <= 0, { overflow });
await shot(page, "06-phone");
await browser.close();
const failed = results.filter((r) => !r.ok).map((r) => r.check);
console.log(JSON.stringify({ checks: results.length, failed }));
process.exitCode = failed.length ? 1 : 0;
