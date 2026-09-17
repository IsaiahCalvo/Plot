// Drives the W3 drawing surface in a real browser and shoots what he would see.
// Usage: node docs/ui/build-v2/w3/drive.mjs [baseUrl]
// Wants a dev server whose PLOT_JOBS_ROOT points at a scratch folder.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://127.0.0.1:5403";
const OUT = path.resolve("docs/ui/build-v2/w3");
const facts = [];

function note(name, value) {
  facts.push({ name, value });
  console.log(`${name}: ${JSON.stringify(value)}`);
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
}

async function makeSheet(page, stamp) {
  await page.locator("[data-empty-create]").click();
  await page.locator("#job-folder").fill(`W3Drawing${stamp}`);
  await page.locator("#project-name").fill(`Drawing ${stamp}`);
  await page.locator("#create").click();
  const add = page.locator('[data-add-sheet="B"] >> visible=true').first();
  await add.waitFor({ timeout: 15000 });
  await add.click();
  await page.waitForSelector("[data-viewport]", { timeout: 15000 });
  await page.waitForTimeout(300);
}

async function arm(page, tool) {
  await page.locator('[data-toggle-chrome="draw"]').click();
  await page.waitForTimeout(120);
  await page.locator(`[data-desk-tool="${tool}"]`).click();
  await page.waitForTimeout(120);
}

/** A page point inside the Viewport, as client pixels. */
async function at(page, fx, fy) {
  const box = await page.locator("[data-viewport]").boundingBox();
  return { x: box.x + box.width * fx, y: box.y + box.height * fy };
}

async function dragBetween(page, from, to, steps = 12) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= steps; step += 1) {
    await page.mouse.move(
      from.x + ((to.x - from.x) * step) / steps,
      from.y + ((to.y - from.y) * step) / steps,
    );
    await page.waitForTimeout(12);
  }
  await page.mouse.up();
  await page.waitForTimeout(160);
}

function counts(page) {
  return page.evaluate(() => ({
    shapes: document.querySelectorAll("[data-shape-id]").length,
    handles: document.querySelectorAll(".handle").length,
    previews: document.querySelectorAll(".shape-creation-preview, .draw-preview").length,
    marquee: document.querySelectorAll(".pick-rect, .pick-lasso").length,
    arrowHeads: document.querySelectorAll(".shape-head").length,
  }));
}

async function enterViewport(page) {
  const middle = await at(page, 0.4, 0.5);
  await page.mouse.dblclick(middle.x, middle.y);
  await page.waitForTimeout(250);
}

async function run(name, width, height) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("dialog", (dialog) => dialog.accept("IDF 2"));
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);
  await makeSheet(page, `${name}${Date.now().toString(36).slice(-4)}`);
  await enterViewport(page);

  // A single click with Line armed must do nothing at all and leave Line armed.
  await arm(page, "line");
  const blank = await at(page, 0.3, 0.3);
  await page.mouse.click(blank.x, blank.y);
  await page.waitForTimeout(200);
  note(`${name}-click-only`, {
    ...(await counts(page)),
    stillArmed: await page.locator('[data-desk-tool="line"]').getAttribute("aria-pressed"),
  });

  // A drag that leaves the viewport and releases outside still commits.
  await arm(page, "line");
  await dragBetween(page, await at(page, 0.2, 0.25), { x: 12, y: 12 });
  note(`${name}-drag-out-of-viewport`, await counts(page));

  // Arrow, rectangle and ellipse by drag.
  for (const [tool, from, to] of [
    ["arrow", [0.25, 0.45], [0.6, 0.45]],
    ["rectangle", [0.25, 0.6], [0.55, 0.8]],
    ["circle", [0.65, 0.6], [0.85, 0.8]],
  ]) {
    await arm(page, tool);
    await dragBetween(page, await at(page, from[0], from[1]), await at(page, to[0], to[1]));
    note(`${name}-drew-${tool}`, await counts(page));
  }
  await shot(page, `${name}-01-shapes-drawn`);

  // Select one, and look at its handles.
  await arm(page, "line");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  const shapes = await page.locator("[data-shape-id]").all();
  if (shapes.length > 0) {
    const box = await shapes[shapes.length - 1].boundingBox();
    if (box) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(220);
    }
  }
  note(`${name}-after-select`, await counts(page));
  await shot(page, `${name}-02-selected-handles`);

  // Marquee across the paper, left to right.
  await dragBetween(page, await at(page, 0.15, 0.2), await at(page, 0.9, 0.9), 8);
  note(`${name}-after-marquee`, await counts(page));
  await shot(page, `${name}-03-after-marquee`);

  // Zoom in and out and count the handles again: they must not vanish or bloat.
  for (const step of ["ControlOrMeta+=", "ControlOrMeta+=", "ControlOrMeta+-"]) {
    await page.keyboard.press(step).catch(() => {});
    await page.waitForTimeout(150);
  }
  note(`${name}-after-zoom`, await counts(page));
  await shot(page, `${name}-04-after-zoom`);

  // Delete, then undo, then redo.
  await page.keyboard.press("Delete");
  await page.waitForTimeout(200);
  const afterDelete = await counts(page);
  await page.keyboard.press("ControlOrMeta+z");
  await page.waitForTimeout(250);
  const afterUndo = await counts(page);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await page.waitForTimeout(250);
  note(`${name}-delete-undo-redo`, { afterDelete, afterUndo, afterRedo: await counts(page) });
  await shot(page, `${name}-05-after-undo-redo`);

  const errors = await page.evaluate(() => window.__plotErrors ?? []);
  note(`${name}-console-errors`, errors.length);
  await browser.close();
}

mkdirSync(OUT, { recursive: true });
await run("desktop", 1440, 900);
await run("phone", 390, 844);
writeFileSync(path.join(OUT, "drive-facts.json"), `${JSON.stringify(facts, null, 2)}\n`);
console.log("done");
