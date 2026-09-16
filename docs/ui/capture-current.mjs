// Walks the running Plot v1 desk and captures the states the v2 redesign has to replace.
// Usage: node docs/ui/capture-current.mjs [baseUrl]
// Expects a dev server whose PLOT_JOBS_ROOT points at a scratch folder, never real job files.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://127.0.0.1:5181";
const OUT = path.resolve("docs/ui/design-v2/current");
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

const notes = [];

async function shot(page, name) {
  mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`shot ${name}`);
  return file;
}

function vis(page, selector) {
  return page.locator(`${selector} >> visible=true`).first();
}

async function click(page, selector) {
  const target = vis(page, selector);
  if ((await target.count()) === 0) {
    console.log(`miss ${selector}`);
    return false;
  }
  await target.click({ timeout: 4000 }).catch((error) => console.log(`fail ${selector}: ${error.message.split("\n")[0]}`));
  await page.waitForTimeout(160);
  return true;
}

async function openMore(page) {
  const more = page.locator('[data-toggle-chrome="more"] >> visible=true').first();
  if ((await more.count()) > 0) {
    await more.click().catch(() => {});
    await page.waitForTimeout(140);
  }
}

async function measure(page, viewport, phase) {
  const data = await page.evaluate(() => {
    const box = (selector) => {
      const node = document.querySelector(selector);
      if (!node) {
        return null;
      }
      const rect = node.getBoundingClientRect();
      return {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      };
    };
    const desk = document.querySelector(".desk");
    return {
      page: { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth },
      tools: box(".sheet-tools"),
      stencil: box(".stencil"),
      paper: box(".paper"),
      viewport: box("[data-viewport]"),
      tabs: box(".sheet-tabs"),
      viewportTools: box(".viewport-tools"),
      deskScroll: desk
        ? {
            clientW: desk.clientWidth,
            clientH: desk.clientHeight,
            scrollW: desk.scrollWidth,
            scrollH: desk.scrollHeight,
            overflow: getComputedStyle(desk).overflow,
          }
        : null,
    };
  });
  notes.push({ viewport, phase, ...data });
}

async function walk(browser, viewport) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='empty']");

  await shot(page, `${viewport.name}-01-landing`);
  await measure(page, viewport.name, "landing");

  await click(page, "[data-empty-create]");
  await shot(page, `${viewport.name}-02-create-dialog`);

  const stamp = `${Date.now()}`.slice(-5);
  await page.locator("#job-folder").fill(`Design${viewport.name}${stamp}`);
  await page.locator("#project-name").fill(`Woodland Library`);
  await click(page, "#create");
  await page.waitForSelector("[data-empty-desk] [data-add-sheet], [data-desk='sheet']", { timeout: 10000 });
  await shot(page, `${viewport.name}-03-project-empty`);
  await measure(page, viewport.name, "project, no sheet");

  await click(page, "[data-empty-desk] [data-add-sheet]");
  await page.waitForSelector("[data-desk='sheet']", { timeout: 10000 });
  await page.waitForTimeout(500);
  await shot(page, `${viewport.name}-04-sheet`);
  await measure(page, viewport.name, "sheet");

  await click(page, '[data-toggle-chrome="stencil"]');
  await shot(page, `${viewport.name}-05-stencil-open`);
  await measure(page, viewport.name, "stencil open");
  await click(page, ".stencil-close");

  if (!(await click(page, '[data-toggle-chrome="draw"]'))) {
    await openMore(page);
    await click(page, '[data-toggle-chrome="draw"]');
  }
  await shot(page, `${viewport.name}-06-draw-menu`);
  await page.keyboard.press("Escape");

  if (!(await click(page, "[data-toggle-chrome='layers']"))) {
    await openMore(page);
    await click(page, "[data-toggle-chrome='layers']");
  }
  await shot(page, `${viewport.name}-07-layers`);
  await page.keyboard.press("Escape");

  await openMore(page);
  await shot(page, `${viewport.name}-08-more-menu`);
  await page.keyboard.press("Escape");

  await click(page, '[data-toggle-chrome="file"]');
  await shot(page, `${viewport.name}-09-file-menu`);
  await page.keyboard.press("Escape");

  // Title block edit mode: the field overlay that reformats the sheet.
  const strip = page.locator("[data-title-block]").first();
  if ((await strip.count()) > 0) {
    await strip.dblclick({ position: { x: 20, y: 120 }, force: true }).catch(() => {});
    await page.waitForTimeout(700);
    await shot(page, `${viewport.name}-10-title-block-edit`);
    await measure(page, viewport.name, "title block edit");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
  }

  // Viewport focus: the floating underlay/calibrate bar.
  const viewportHit = page.locator("[data-viewport]").first();
  if ((await viewportHit.count()) > 0) {
    await viewportHit.dblclick({ position: { x: 120, y: 120 }, force: true }).catch(() => {});
    await page.waitForTimeout(600);
    await shot(page, `${viewport.name}-11-viewport-focus`);
    await measure(page, viewport.name, "viewport focus");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }

  if (!(await click(page, "[data-toggle-chrome='schedules']"))) {
    await openMore(page);
    await click(page, "[data-toggle-chrome='schedules']");
  }
  await click(page, '[data-open-schedule="camera"]');
  await page.waitForTimeout(300);
  await shot(page, `${viewport.name}-12-camera-schedule`);
  await measure(page, viewport.name, "camera schedule");

  await context.close();
}

const browser = await chromium.launch({ channel: "chrome", headless: true }).catch(() => chromium.launch({ headless: true }));
try {
  for (const viewport of VIEWPORTS) {
    await walk(browser, viewport);
  }
} finally {
  await browser.close();
}
mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, "measures.json"), JSON.stringify(notes, null, 2));
console.log(`\nWrote ${path.join(OUT, "measures.json")}`);
