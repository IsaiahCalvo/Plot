// The edit strip look: Viewport mode and Title block mode at 1440 x 900 and
// 390 wide, so the slim strip on the toolbar's edge can be compared before and
// after (docs/ui/edit-strip/). Also checks the strip has no gap to the toolbar,
// no page overflow at 390, and that Done and Esc both leave.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/edit-strip-look.mjs http://127.0.0.1:5891 docs/ui/edit-strip after
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { enterViewport, resetViewportJob } from "./lib/viewport-owns-kit.mjs";

const [baseUrl, outDir, tag = "after"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/edit-strip-look.mjs <base url> <out dir> [tag]");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const focus = (page) => page.locator("[data-desk]").first().getAttribute("data-focus");
const facts = (page) =>
  page.evaluate(() => {
    const bar = [...document.querySelectorAll("[data-edit-crumbs]")].find((n) => n.getClientRects().length);
    if (!bar) return { bar: false };
    const b = bar.getBoundingClientRect();
    const next = bar.nextElementSibling?.getBoundingClientRect();
    const phoneBar = document.querySelector(".region-phone")?.getBoundingClientRect();
    return {
      bar: true,
      text: bar.textContent.replace(/\s+/g, " ").trim(),
      title: bar.querySelector("[title]")?.getAttribute("title") ?? "",
      h: Math.round(b.height),
      barW: Math.round(b.width),
      gapToToolbar: next ? Math.round(next.top - b.bottom) : phoneBar ? Math.round(phoneBar.top - b.bottom) : null,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      fitsWidth: b.left >= 0 && b.right <= window.innerWidth,
    };
  });

for (const [w, h] of [[1440, 900], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log(JSON.stringify({ w, pageError: e.message })));
  await resetViewportJob(baseUrl);
  await openJob(page, baseUrl);
  const inVp = await enterViewport(page, "WAP-1-03");
  await page.waitForTimeout(300);
  // The phone opens the picked Device's card over the bottom; close it to see the strip.
  if (await page.locator("[data-dc-close]").count()) await page.locator("[data-dc-close]").first().click();
  await page.waitForTimeout(300);
  console.log(JSON.stringify({ w, mode: "viewport", entered: inVp, ...(await facts(page)) }));
  await page.screenshot({ path: `${outDir}/${tag}-viewport-${w}.png` });
  await page.click("[data-edit-done]");
  await page.waitForTimeout(300);
  console.log(JSON.stringify({ w, doneLeavesViewport: (await focus(page)) === "sheet" }));
  await page.locator("[data-title-block]").first().dblclick({ force: true });
  await page.waitForTimeout(500);
  console.log(JSON.stringify({ w, mode: "titleBlock", focus: await focus(page), ...(await facts(page)) }));
  await page.screenshot({ path: `${outDir}/${tag}-title-block-${w}.png` });
  await page.mouse.click(5, h / 2);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  console.log(JSON.stringify({ w, escLeavesTitleBlock: (await focus(page)) === "sheet" }));
  await context.close();
}

// Split view and the whole set at 1440: the strip rides the dock in the active
// pane, and the whole set (no desk) shows no strip at all.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log(JSON.stringify({ split: true, pageError: e.message })));
  await resetViewportJob(baseUrl);
  await openJob(page, baseUrl);
  const menu = async (label) => {
    await page.click("[data-split-menu]");
    await page.waitForTimeout(150);
    await page.click(`.canvas-menu .menu-item:has-text("${label}")`);
    await page.waitForTimeout(800);
  };
  await menu("Split left and right");
  const inVp = await enterViewport(page, "WAP-1-03");
  await page.waitForTimeout(300);
  console.log(JSON.stringify({ split: "columns", entered: inVp, ...(await facts(page)) }));
  await page.screenshot({ path: `${outDir}/${tag}-split-viewport-1440.png` });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await menu("Whole set: one column");
  console.log(JSON.stringify({ wholeSet: true, ...(await facts(page)) }));
  await page.screenshot({ path: `${outDir}/${tag}-whole-set-1440.png` });
  await context.close();
}
await browser.close();
