// Mt Vernon gap 8 look: on the built site, open a plan of another floor than a closet's, press the closet's
// "Show riser on plan", click on the plan, and see the RISER DOWN TO tag land and stay a riser tag.
//   node scripts/riser-tag-look.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL, viewportCenter } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await page.waitForTimeout(1500);
  // The sample school is one floor: make B1 (the building plan; B2 is the site aerial) its second floor in the kept copy, then open it again.
  await page.evaluate(([key, file]) => {
    const store = JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem(key));
    for (const section of store[file].sections) for (const sheet of section.sheets) if (sheet.id === "B1") sheet.buildingFloor = 2;
    localStorage.setItem(key, JSON.stringify(store));
  }, ["plot.site.plots.v1", SCHOOL]);
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await page.waitForTimeout(1500);
  const job = (await jobs(page))[SCHOOL];
  const plans = job.sections.find((s) => s.letter === "B").sheets.map((s) => ({ id: s.id, floor: s.buildingFloor, building: s.building ?? "" }));
  const closets = (job.closets ?? []).map((c) => ({ id: c.id, name: c.name, floor: c.buildingFloor, building: c.building ?? "" }));
  console.log({ plans, closets });
  const pick = plans.filter((p) => p.id === "B1").flatMap((p) => closets.filter((c) => c.floor !== p.floor && (!c.building || !p.building || c.building === p.building)).map((c) => ({ p, c })))[0];
  if (!pick) throw new Error("No plan of another floor in the sample job");
  await openSheetTab(page, pick.p.id);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  if (!(await page.locator("[data-closets-pane]").isVisible().catch(() => false))) await page.click('.icon-rail [data-left-panel="closets"]');
  await page.waitForSelector("[data-closets-pane]");
  console.log("spot buttons:", await page.locator("[data-cl-spot]").evaluateAll((els) => els.map((el) => `${el.dataset.clSpot} ${el.dataset.clRiser ?? ""} ${el.textContent}`)));
  await page.screenshot({ path: path.join(outDir, "pane.png") });
  const button = page.locator(`[data-cl-spot="${pick.c.id}"][data-cl-riser]`);
  await button.scrollIntoViewIfNeeded();
  console.log("button:", await button.innerText());
  await page.screenshot({ path: path.join(outDir, "card.png") });
  await button.click();
  await page.waitForTimeout(400);
  const center = await viewportCenter(page);
  await page.mouse.move(center.x - 40, center.y);
  await page.mouse.move(center.x, center.y);
  await page.waitForTimeout(300);
  console.log("hint:", await page.locator("[data-closet-insert-hint]").innerText().catch(() => "none"));
  await page.screenshot({ path: path.join(outDir, "ghost.png") });
  await page.mouse.click(center.x, center.y);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(outDir, "placed.png") });
  const after = (await jobs(page))[SCHOOL];
  const closet = after.closets.find((c) => c.id === pick.c.id);
  console.log("spots:", JSON.stringify([closet.spot, ...(closet.moreSpots ?? [])]));
  const words = after.sections.flatMap((s) => s.sheets).find((s) => s.id === pick.p.id).shapes.filter((s) => /^RISER/.test(s.geom?.text ?? "")).map((s) => s.geom.text);
  console.log("riser tags:", words);
} finally {
  console.log("errors:", errors);
  await browser.close();
}
