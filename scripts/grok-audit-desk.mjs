import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startWalkServer } from "./lib/walk-env.mjs";
import { applyActionsInOneSync, previewAction } from "../src/document/model.ts";
import { writePlot } from "../src/document/plot-store.ts";
import { newProjectDocument } from "../src/document/new-project.ts";

const duration = Number(process.env.PLOT_AUDIT_MINUTES ?? 10) * 60_000;
assert(Number.isFinite(duration) && duration >= 0, "PLOT_AUDIT_MINUTES must be a nonnegative number");
assert(!process.env.PLOT_AUDIT_URL && !process.env.PLOT_JOBS_ROOT, "Use the isolated jobs root");
const server = await startWalkServer();
let browser;

function fixture(name, count, sheets) {
  let doc = newProjectDocument({ name });
  for (let floor = 2; floor <= sheets; floor++) {
    doc = previewAction({ document: doc, action: { type: "createSheet", section: "B", name: `Plan ${floor}` } });
  }
  const drops = Array.from({ length: count }, (_, i) => ({
    sheetId: "B1", blockId: i % 2 === 0 ? "block-c" : "block-d",
    xIn: 1 + (i % 25) * 0.83, yIn: 1 + Math.floor(i / 25) * 0.75,
  }));
  const [first, ...more] = drops;
  doc = applyActionsInOneSync(doc, [
    { type: "placeUnderlay", sheetId: "B1", fileName: "Floor plan.pdf", mimeType: "application/pdf",
      bytesBase64: readFileSync("scripts/demo/demo-floor-plan.pdf").toString("base64"),
      page: 1, pageCount: 1, sourceWidth: 612, sourceHeight: 792, measured: false },
    ...(first ? [{ type: "dropDevice", ...first, more }] : []),
  ]);
  writePlot({ document: doc, path: path.join(server.jobsRoot, name, name + ".plt"), create: true });
}

async function open(browser, name, width, mobile = false) {
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 900 },
    isMobile: mobile, hasTouch: mobile, acceptDownloads: true,
  });
  page.on("pageerror", (error) => console.error(error));
  await page.addInitScript(() => { globalThis.plotSuiteOff = true; });
  await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(`${name}/${name}.plt`)}`, { waitUntil: "commit", timeout: 60_000 });
  try {
    await page.locator('[data-desk="sheet"]').waitFor({ timeout: 120_000 });
  } catch (error) {
    throw new Error(await page.locator("body").innerText(), { cause: error });
  }
  if (mobile) await page.locator('[data-phone-stop="sheets"]').filter({ visible: true }).first().tap();
  const tab = page.locator('[data-open-sheet="B1"]').filter({ visible: true }).first();
  await (mobile ? tab.tap() : tab.click());
  await page.locator('[data-desk][data-sheet-id="B1"]').waitFor();
  return page;
}

async function phone(browser, width) {
  const page = await open(browser, `Phone${width}`, width, true);
  const tap = (selector) => page.locator(selector).filter({ visible: true }).first().tap();
  const before = await page.locator(".device-mark").count();
  await tap('[data-phone-stop="stencil"]');
  await tap('.tile[data-block-id]');
  const plan = await page.locator("[data-viewport]").boundingBox();
  await page.touchscreen.tap(plan.x + plan.width * 0.5, plan.y + plan.height * 0.5);
  await page.waitForFunction((count) => document.querySelectorAll(".device-mark").length === count + 1, before);
  await tap('[data-phone-stop="file"]');
  await tap('[data-phone-schedule="camera"]');
  await page.locator('[data-schedule-grid="camera"]').first().waitFor();
  await tap("[data-close-schedule]");
  await tap('[data-phone-stop="file"]');
  const download = page.waitForEvent("download");
  await tap("[data-phone-export-pdf]");
  assert.equal((await download).suggestedFilename(), `Phone${width}.pdf`);
  await page.close();
  console.log(`${width}px touch placement, Camera Schedule and PDF passed`);
}

async function desk(browser) {
  const page = await open(browser, "Audit", 1440);
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-sheet-tab")), "B1");
  let pan = false;
  let snap = false;
  for (let index = 0; index < 96 && !snap; index++) {
    await page.keyboard.press("Tab");
    const active = await page.evaluate(() => ({
      pan: document.activeElement?.matches('[data-desk-tool="pan"]'),
      snap: document.activeElement?.getAttribute("aria-label")?.startsWith("Snap"),
    }));
    pan ||= active.pan;
    snap ||= active.snap;
  }
  assert(pan && snap, "Tab reaches Pages, Pan and Snap");
  const unnamed = await page.evaluate(() => Array.from(document.querySelectorAll("button")).filter((node) =>
    node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    !node.textContent.trim() && !node.getAttribute("aria-label") && !node.getAttribute("aria-labelledby") && !node.title
  ).map((node) => node.outerHTML.split(">")[0]));
  assert.deepEqual(unnamed, []);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  async function measure() {
    await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics");
    return Object.fromEntries(metrics.filter(({ name }) => ["Nodes", "JSEventListeners"].includes(name)).map(({ name, value }) => [name, value]));
  }
  const initialDevices = await page.locator(".device-mark").count();
  assert.equal(initialDevices, 500);
  async function cycle() {
    const click = (selector) => page.locator(selector).filter({ visible: true }).first().click();
    const panel = page.locator('.icon-rail [data-left-panel="stencil"]');
    if (await panel.getAttribute("aria-pressed") !== "true") await panel.click();
    await click('.tile[data-block-id]');
    const plan = page.locator("[data-viewport]");
    const box = await plan.boundingBox();
    await page.mouse.move(box.x + box.width * 0.54, box.y + box.height * 0.58);
    await page.mouse.wheel(13, 16);
    await plan.click({ position: { x: 15, y: 15 }, force: true });
    await page.waitForFunction((count) => document.querySelectorAll(".device-mark").length === count + 1, initialDevices);
    await page.keyboard.press("Escape");
    await page.keyboard.press("ControlOrMeta+z");
    await page.waitForFunction((count) => document.querySelectorAll(".device-mark").length === count, initialDevices);
    const schedule = page.locator('[data-left-panel="schedules"]');
    if (await schedule.getAttribute("aria-pressed") !== "true") await schedule.click();
    await click('[data-open-schedule="door"]');
    await page.locator('[data-schedule-grid="door"]').first().waitFor();
    await click("[data-close-schedule]");
    await page.locator('[data-schedule="door"]').waitFor({ state: "detached" });
  }
  await cycle();
  const baseline = await measure();
  const deadline = Date.now() + duration;
  let cycles = 0;
  do {
    await cycle();
    cycles++;
  } while (cycles < 5 || Date.now() < deadline);
  const after = await measure();
  console.log({ cycles, baseline, after });
  assert(after.Nodes < baseline.Nodes * 2, "DOM nodes stay below twice the warm count");
  assert(after.JSEventListeners < baseline.JSEventListeners * 2, "Listeners stay below twice the warm count");
  await page.close();
}

try {
  fixture("Audit", 500, 60);
  fixture("Phone390", 1, 1);
  fixture("Phone430", 1, 1);
  browser = await chromium.launch();
  await phone(browser, 390);
  await phone(browser, 430);
  await desk(browser);
} finally {
  await browser?.close();
  await server.stop();
}
