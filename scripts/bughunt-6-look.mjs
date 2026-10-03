// Bughunt 6 look (2026-10-03): the Blocks panel's camera tiles at every left
// panel width, on the built site at 1440x900, then at 390 px.
//   python3 -m http.server 8761 --directory dist-site
//   node scripts/bughunt-6-look.mjs http://localhost:8761 <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openStencil } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/bughunt-6-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1200);
await openStencil(page);
await page.waitForTimeout(300);

/** Rows of the first long group's visible tiles: how many tiles sit on each row. */
const rows = () =>
  page.evaluate(() => {
    const cat = document.querySelector("[data-stencil] .cat.has-more");
    if (!cat) return null;
    const tops = new Map();
    for (const tile of cat.querySelectorAll(".tile")) {
      const r = tile.getBoundingClientRect();
      if (r.width === 0) continue;
      tops.set(Math.round(r.top), (tops.get(Math.round(r.top)) ?? 0) + 1);
    }
    const more = cat.querySelector("[data-cat-more]");
    return { rows: [...tops.values()], more: more && more.offsetParent ? more.textContent : "(hidden)" };
  });

const handle = page.locator("[data-left-resize]").first();
for (const width of [264, 330, 400, 460, 528]) {
  const box = await handle.boundingBox();
  const host = await page.locator("[data-left-panel-host]").first().boundingBox();
  await page.mouse.move(box.x + 3, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(host.x + width, box.y + 200, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  console.log(width, JSON.stringify(await rows()));
  await page.screenshot({ path: path.join(outDir, `tiles-${width}.png`), clip: { x: 0, y: 0, width: 620, height: 520 } });
}
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
console.log("phone sideways px", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await page.screenshot({ path: path.join(outDir, "phone-390.png") });
// The phone's Blocks drawer: whole rows there too.
await page.locator("[data-phone-tab='stencil'], [data-phone-drawer='stencil'], button:has-text('Stencil')").first().click().catch(() => {});
await page.waitForTimeout(600);
console.log("phone blocks", JSON.stringify(await rows()), "sideways", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await page.screenshot({ path: path.join(outDir, "phone-390-blocks.png") });
console.log("errors", errors);
await browser.close();
