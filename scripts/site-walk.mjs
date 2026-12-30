// The live test site walk: open the built site (npm run site:build) the way
// Isaiah would and use it. Serve dist-site first, then:
//   python3 -m http.server 8732 --directory dist-site
//   node scripts/site-walk.mjs http://localhost:8732 <shots dir>
// Steps: open the sample school, place a Device, draw a home run, open a
// Typical, switch Sheets (riser, panel, schedule, site), Issue, reload, make a
// blank job, then a phone-width look. Exits 1 when any step fails.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SCHOOL, armPathway, jobs, onScreen, onSheet, openFile, openSheetTab, openStencil, sheetOf, toastText, viewportMapper, waitForJobs } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/site-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const results = [];
const problems = [];
const report = (step, ok, note = "") => {
  results.push({ step, ok, note });
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });

// Shared memory in /dev/shm, not the temp folder: a full disk crashes the page otherwise.
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text().slice(0, 200)}`));
page.on("response", (r) => r.status() >= 400 && problems.push(`http ${r.status()} ${r.url()}`));

// 1. First visit opens the sample school on B1.
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);
const name = (await page.locator(".app").innerText()).includes("Sample School");
const placedAtStart = (await page.locator("[data-device-id][data-block-id]").count());
report("open sample school", name && placedAtStart > 30, `${placedAtStart} Devices on screen`);
await shot(page, "01-sample-school-b1");

// 2. Place a camera from the Stencil in Classroom 107.
await openStencil(page);
await page.locator('[data-block-id="block-c"] >> visible=true').first().click();
await page.waitForTimeout(200);
let vp = await viewportMapper(page);
const spot = vp.at(6.9, 10.2);
await page.mouse.click(spot.x, spot.y);
await page.waitForTimeout(400);
await page.keyboard.press("Escape");
let all = await waitForJobs(page, (j) => onSheet(j[SCHOOL], "B1").length > 44);
report("place a camera", onSheet(all[SCHOOL], "B1").length === 45, `${onSheet(all[SCHOOL], "B1").length} Devices saved on B1 · ${await toastText(page)}`);
await shot(page, "02-placed-camera");

// 3. Draw a home run with the Pathway tool: three clicks and a double click.
const before = sheetOf(all[SCHOOL], "B1").pathways?.length ?? 0;
await armPathway(page, "homeRun");
vp = await viewportMapper(page);
const pts = [[3.8, 13.3], [11.3, 13.3], [11.3, 12.5]];
for (const [x, y] of pts) {
  const p = vp.at(x, y);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(150);
}
const end = vp.at(13, 12.5);
await page.mouse.dblclick(end.x, end.y);
await page.waitForTimeout(500);
await page.keyboard.press("Escape");
all = await waitForJobs(page, (j) => (sheetOf(j[SCHOOL], "B1").pathways?.length ?? 0) > before);
const after = sheetOf(all[SCHOOL], "B1").pathways?.length ?? 0;
report("draw a home run", after === before + 1, `${before} -> ${after} Pathways`);
await shot(page, "03-home-run");

// 4. Open Typical A1 from the Typicals pane, then its detail Sheet.
await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
await page.waitForTimeout(500);
const row = page.locator('[data-ty-open]:has-text("A1")').first();
const hasTyp = (await row.count()) > 0;
if (hasTyp && (await row.getAttribute("aria-pressed")) !== "true") await row.click();
await page.waitForTimeout(1000);
const editor = await page.evaluate(() => document.body.innerText.match(/Card Reader Door, Electrified Mortise Lock/)?.[0] ?? "");
report("open a Typical", hasTyp && Boolean(editor), editor || "no Typical A1 in the pane");
await shot(page, "04-typical-a1");
const detail = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((n) => n.getAttribute("data-sheet-tab")).filter((id) => /^[LO]/.test(id)));
if (detail[0]) await openSheetTab(page, detail[0]);
await shot(page, "05-typical-detail-sheet");

// 5. Switch Sheets: riser, panel layout, schedule, site plan, cover.
for (const id of ["C1", "H1", "I1", "B2", "A1"]) {
  await openSheetTab(page, id);
  const drawn = await page.locator("[data-viewport], .detail-sheet, svg").count();
  report(`sheet ${id}`, drawn > 0 && problems.length === 0, problems.at(-1) ?? "");
  await shot(page, `06-sheet-${id}`);
}
await openSheetTab(page, "B1");

// 6. Issue the set: the PDF shows on screen.
await page.click('[data-head-menu="share"]');
await page.click("#print-set");
await page.waitForTimeout(600);
await shot(page, "07-issue-prompt");
await page.click("[data-print-confirm]");
const preview = await page.waitForSelector("[data-demo-preview] canvas", { timeout: 120000 }).then(() => true).catch(() => false);
await page.waitForTimeout(1500);
report("issue PDF", preview, await toastText(page));
await shot(page, "08-issue-preview");
if (await onScreen(page, "[data-demo-close]")) await page.click("[data-demo-close]");

// 7. Reload: the camera and the home run are still there.
await page.reload();
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);
all = await jobs(page);
const kept = onSheet(all[SCHOOL], "B1").length === 45 && (sheetOf(all[SCHOOL], "B1").pathways?.length ?? 0) === after;
report("reload keeps the edits", kept && (await page.locator("[data-device-id][data-block-id]").count()) >= 45);
await shot(page, "09-after-reload");

// 8. A new blank job from File.
await openFile(page);
await page.locator("[data-empty-create] >> visible=true").first().click();
await page.waitForTimeout(400);
await page.locator("#job-folder").fill("Blank Test Job");
await page.locator("#project-name").fill("Blank Test");
await page.locator("#create").click();
all = await waitForJobs(page, (j) => Object.keys(j).some((k) => k.startsWith("Blank Test Job/")));
report("new blank job", Object.keys(all).some((k) => k.startsWith("Blank Test Job/")), Object.keys(all).join(", "));
await page.waitForTimeout(800);
await shot(page, "10-new-blank-job");

// 9. Open the two-story sample from File: two floor plans and a riser with both floors.
await openFile(page);
await page.locator("[data-open-another] >> visible=true").first().click();
await page.waitForTimeout(400);
await page.locator('[data-open-dialog] [data-open-path*="Two-Story"]').first().click();
await page.waitForTimeout(1500);
const twoStory = (await page.locator(".app").innerText()).includes("Sample Two-Story School");
await shot(page, "12-two-story-b1");
await openSheetTab(page, "B2");
await shot(page, "13-two-story-b2");
await openSheetTab(page, "C1");
await shot(page, "14-two-story-riser");
report("open the two-story sample", twoStory && (await page.locator("[data-sheet-tab='B2']").count()) > 0);

// 10. Phone width.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
await shot(page, "11-phone");

report("no console errors", problems.length === 0, problems.slice(0, 5).join(" | "));
await browser.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
