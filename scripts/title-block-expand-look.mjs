// The Title block Expand look (docs/ui/title-block-expand/): the blue edge in
// Title block mode, Expand mid-flight and landed, for the Sheet's vertical title
// block and a test-only level one, at 1440 x 900 and 390 x 844, plus the ways
// out, live typing both ways, undo, reload, and reduced motion.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/title-block-expand-look.mjs http://127.0.0.1:5931 docs/ui/title-block-expand after
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { resetViewportJob } from "./lib/viewport-owns-kit.mjs";
import { enterTitleBlock, expandFacts, fieldWords, finishAll, focusOf, freezeAt, makeStripLevel } from "./lib/title-block-expand-kit.mjs";

const [baseUrl, outDir, tag = "after"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/title-block-expand-look.mjs <base url> <out dir> [tag]");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const log = (facts) => console.log(JSON.stringify(facts));
const shot = (page, name) => page.screenshot({ path: `${outDir}/${tag}-${name}.png` });

async function fresh(w, h, options = {}) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, ...options });
  const page = await context.newPage();
  page.on("pageerror", (e) => log({ w, pageError: e.message }));
  await resetViewportJob(baseUrl);
  await openJob(page, baseUrl);
  return { context, page };
}

async function expand(page, mid) {
  await page.click("[data-tb-expand]");
  if (mid) {
    await freezeAt(page, 90);
    await page.waitForTimeout(60);
    await mid();
  }
  await finishAll(page);
}

for (const [w, h] of [[1440, 900], [390, 844]]) {
  const { context, page } = await fresh(w, h);
  await enterTitleBlock(page);
  log({ w, step: "mode", focus: await focusOf(page), ...(await expandFacts(page)) });
  await shot(page, `mode-${w}`);
  if (tag === "before") {
    await context.close();
    continue;
  }
  await expand(page, () => shot(page, `mid-vertical-${w}`));
  log({ w, step: "expanded", ...(await expandFacts(page)) });
  await shot(page, `expanded-vertical-${w}`);
  // Type in the copy: the Sheet shows it at once.
  await page.keyboard.press("End");
  await page.keyboard.type(" EXPANDED");
  log({ w, step: "typed in copy", words: await fieldWords(page, "drawingTitle") });
  await page.locator('.tb-float-strip [data-field="projectName"]').click();
  await page.keyboard.press("End");
  await page.keyboard.type(" X");
  await page.waitForTimeout(500);
  log({ w, step: "typed project", words: await fieldWords(page, "projectName") });
  // Esc puts the copy back and keeps the mode; the caret follows to the Sheet.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  log({ w, step: "esc", focus: await focusOf(page), ...(await expandFacts(page)) });
  // Undo from the Sheet's title block, then Expand: the copy shows the undo.
  await page.keyboard.type("Z");
  await page.waitForTimeout(300);
  await expand(page);
  log({ w, step: "expand after typing on sheet", words: await fieldWords(page, "projectName") });
  // Ctrl Z in a field of the copy undoes the typing there, on the Sheet too.
  await page.locator('.tb-float-strip [data-field="projectName"]').click();
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(300);
  log({ w, step: "ctrl z in copy", words: await fieldWords(page, "projectName") });
  // Leave, then Undo and Redo from the bar; the copy shows what the Sheet shows.
  await page.click("[data-edit-done]");
  await page.waitForTimeout(600);
  const bar = (name) => page.locator(`[data-history="${name}"]:visible`).first();
  if ((await bar("undo").count()) > 0 && (await bar("undo").isEnabled())) {
    await bar("undo").click();
    await page.waitForTimeout(400);
    log({ w, step: "undo", words: await fieldWords(page, "projectName") });
    await bar("redo").click();
    await page.waitForTimeout(400);
    log({ w, step: "redo", words: await fieldWords(page, "projectName") });
  }
  await enterTitleBlock(page);
  await expand(page);
  log({ w, step: "copy after undo and redo", words: await fieldWords(page, "projectName") });
  // A click on the dim puts it back.
  const region = (await expandFacts(page)).region;
  await page.mouse.click(region.left + 20, region.bottom - (w < 500 ? 20 : 120));
  await page.waitForTimeout(500);
  log({ w, step: "click dim", focus: await focusOf(page), ...(await expandFacts(page)) });
  // Collapse (the same button) mid-flight back.
  await expand(page);
  await page.click("[data-tb-expand]");
  await freezeAt(page, 90);
  await page.waitForTimeout(60);
  await shot(page, `mid-collapse-${w}`);
  await finishAll(page);
  log({ w, step: "collapse", ...(await expandFacts(page)) });
  // Done leaves the mode and the copy.
  await expand(page);
  await page.click("[data-edit-done]");
  await page.waitForTimeout(600);
  log({ w, step: "done", focus: await focusOf(page), hosts: (await expandFacts(page)).hostCount });
  // Reload while expanded: back on the Sheet, the words kept.
  await enterTitleBlock(page);
  await expand(page);
  await page.keyboard.press("End");
  await page.keyboard.type(" R");
  await page.waitForTimeout(900);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk]");
  await page.waitForTimeout(600);
  log({ w, step: "reload", focus: await focusOf(page), hosts: (await expandFacts(page)).hostCount, words: await fieldWords(page, "drawingTitle") });
  await context.close();
}

// The test-only level title block along the paper's foot: Expand needs no turn.
for (const [w, h] of tag === "before" ? [] : [[1440, 900], [390, 844]]) {
  const { context, page } = await fresh(w, h);
  await makeStripLevel(page);
  await page.waitForTimeout(200);
  await enterTitleBlock(page);
  await page.keyboard.type(" LEVEL");
  log({ w, step: "level: typed on sheet", words: await fieldWords(page, "drawingTitle") });
  await shot(page, `mode-level-${w}`);
  await expand(page, () => shot(page, `mid-level-${w}`));
  log({ w, step: "level expanded", ...(await expandFacts(page)) });
  await shot(page, `expanded-level-${w}`);
  await context.close();
}

// The edge close up, at 4x: the blue is the title block's own border, on its edge.
for (const mode of ["sheet", "titleBlock"]) {
  const { context, page } = await fresh(1440, 900, { deviceScaleFactor: 4 });
  if (mode === "titleBlock") await enterTitleBlock(page);
  const box = await page.locator(".title-strip").first().boundingBox();
  await page.screenshot({ path: `${outDir}/${tag}-edge-zoom-${mode}.png`, clip: { x: box.x - 6, y: box.y - 6, width: 80, height: 60 } });
  await context.close();
}

// Reduced motion: no flight, it is simply there.
if (tag !== "before") {
  const { context, page } = await fresh(1440, 900, { reducedMotion: "reduce" });
  await enterTitleBlock(page);
  await page.click("[data-tb-expand]");
  await page.waitForTimeout(30);
  log({ step: "reduced motion", ...(await expandFacts(page)) });
  await context.close();
}

await browser.close();
