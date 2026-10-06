// The dock search strip and the side mode bar (Isaiah, 2026-10-06): search open
// with a query, Viewport mode at rest and on hover, at 1440 x 900 and 390 wide.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/dock-search-strip-look.mjs http://127.0.0.1:5897 docs/ui/dock-search-strip after
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { enterViewport, resetViewportJob } from "./lib/viewport-owns-kit.mjs";

const [baseUrl, outDir, tag = "after"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/dock-search-strip-look.mjs <base url> <out dir> [tag]");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const focus = (page) => page.locator("[data-desk]").first().getAttribute("data-focus");
const rect = (page, sel) =>
  page.evaluate((s) => {
    const n = [...document.querySelectorAll(s)].find((e) => e.getClientRects().length);
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom), r: Math.round(r.right) };
  }, sel);

for (const [w, h] of [[1440, 900], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log(JSON.stringify({ w, pageError: e.message })));
  await resetViewportJob(baseUrl);
  await openJob(page, baseUrl);
  // Search: the dock's button on desktop, Ctrl+K where there is no dock.
  if (await page.locator("[data-open-command-line]:visible").count()) await page.click("[data-open-command-line]:visible");
  else await page.keyboard.press("Control+k");
  await page.waitForTimeout(300);
  await page.keyboard.type("line");
  await page.waitForTimeout(250);
  const typedIn = await page.evaluate(() => document.activeElement?.matches("[data-command-input]") ?? false);
  console.log(JSON.stringify({ w, search: true, typedIn, strip: await rect(page, "[data-command-line]"), dock: await rect(page, "[data-dock]"), list: await rect(page, "[data-cl-list]") }));
  await page.screenshot({ path: `${outDir}/${tag}-search-${w}.png` });
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  console.log(JSON.stringify({ w, escCloses: (await page.locator("[data-command-line]").count()) === 0 }));

  const inVp = await enterViewport(page, "WAP-1-03");
  await page.waitForTimeout(300);
  if (await page.locator("[data-dc-close]").count()) await page.locator("[data-dc-close]").first().click();
  await page.mouse.move(w / 2, 200);
  await page.waitForTimeout(300);
  const bar = await rect(page, "[data-edit-crumbs]");
  console.log(JSON.stringify({ w, viewport: inVp, bar, dock: await rect(page, "[data-dock]"), overflowX: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth) }));
  await page.screenshot({ path: `${outDir}/${tag}-viewport-${w}.png` });
  if (bar) {
    await page.mouse.move(bar.x + bar.w / 2, bar.y + bar.h / 2);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${outDir}/${tag}-viewport-hover-${w}.png` });
    const exit = await rect(page, "[data-edit-done]");
    if (exit) {
      await page.mouse.click(exit.x + exit.w / 2, exit.y + exit.h / 2);
      await page.waitForTimeout(300);
      console.log(JSON.stringify({ w, exitLeaves: (await focus(page)) === "sheet" }));
    }
  }
  await enterViewport(page, "WAP-1-03");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  console.log(JSON.stringify({ w, escLeaves: (await focus(page)) === "sheet" }));
  await page.locator("[data-title-block]").first().dblclick({ force: true });
  await page.waitForTimeout(500);
  console.log(JSON.stringify({ w, titleBlock: await focus(page), bar: await rect(page, "[data-edit-crumbs]") }));
  await page.screenshot({ path: `${outDir}/${tag}-title-block-${w}.png` });
  await context.close();
}
await browser.close();
