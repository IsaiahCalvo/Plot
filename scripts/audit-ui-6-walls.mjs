// UI audit 6, wall Fill (docs/ui/audit-ui/ROUND-6.md): on the built site, draw three walls on B01 in the
// Viewport, set them to Solid, Hatch and None, look at each, and write the job out for `plot job issue`.
//   node scripts/audit-ui-6-walls.mjs <base url> <shots dir> <job out.plt>
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openSheetTab, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir, jobOut] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 3 })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await wait(1500);
await openSheetTab(page, "B1");
await wait(800);
const frame = await page.locator("[data-desk] .viewport-edge").first().boundingBox();
// The plan's empty band under the building, left of the scale bar's words.
const at = (fx, fy) => ({ x: frame.x + frame.width * fx, y: frame.y + frame.height * fy });
await page.mouse.dblclick(at(0.5, 0.9).x, at(0.5, 0.9).y);
await wait(800);
const fills = ["solid", "hatch", "none"];
for (const [i, fill] of fills.entries()) {
  // W then Enter, as the dock's tip says ("W ↵").
  await page.keyboard.press("w");
  await page.keyboard.press("Enter");
  await wait(200);
  const a = at(0.2 + i * 0.12, 0.83);
  const b = at(0.29 + i * 0.12, 0.83);
  await page.mouse.click(a.x, a.y);
  await wait(150);
  await page.mouse.click(b.x, b.y);
  await wait(200);
  await page.keyboard.press("Enter");
  await wait(500);
  await page.keyboard.press("Escape");
  await wait(300);
  await page.mouse.click((a.x + b.x) / 2, a.y);
  await wait(500);
  // The Style section's Fill type list (fill-style-panel.ts): None, Solid or a hatch.
  const type = page.locator("button[data-fs-type]:visible").first();
  const found = await type.count();
  check(found > 0, `wall ${i + 1}: picking it shows the Fill choice`);
  if (!found) continue;
  await type.click();
  await wait(200);
  await page.locator(`.fs-opt[data-value="${fill === "hatch" ? "ANSI31" : fill}"]`).first().click();
  await wait(600);
  const now = await page.locator("button[data-fs-type]:visible").first().getAttribute("data-fs-now");
  check(now === (fill === "hatch" ? "ANSI31" : fill), `wall ${i + 1}: Fill reads ${fill}`);
  await page.keyboard.press("Escape");
  await wait(300);
}
await page.keyboard.press("Escape");
await wait(300);
await page.mouse.click(at(0.5, 0.95).x, at(0.5, 0.95).y);
await wait(600);
const c = at(0.385, 0.83);
await page.screenshot({ path: path.join(outDir, "d08-wall-fills-desk.png"), clip: { x: c.x - 200, y: c.y - 14, width: 400, height: 28 } });
const job = (await jobs(page))[SCHOOL];
const walls = (job?.sections ?? []).flatMap((s) => s.sheets).find((s) => s.id === "B1")?.shapes.filter((x) => x.geom.kind === "wall") ?? [];
const kindOf = (w) => w.fill?.kind ?? w.geom.fill ?? null;
console.log("walls on B1:", JSON.stringify(walls.map(kindOf)));
check(JSON.stringify(walls.map(kindOf)) === JSON.stringify(fills), "the job keeps each wall's Fill");
if (job && jobOut) writeFileSync(jobOut, JSON.stringify(job));
check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
await browser.close();
process.exit(failures ? 1 : 0);
