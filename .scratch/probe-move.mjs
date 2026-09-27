import { chromium } from "playwright";
import { clickFirst } from "../scripts/lib/chrome-doors.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("ERROR:", e.message));
await page.goto("http://127.0.0.1:5410", { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
await page.fill("#job-folder", `move-${Date.now()}`);
await page.fill("#project-name", "Move probe");
await page.click("#create");
await page.waitForTimeout(400);
await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(400);

const vp = await page.locator("[data-viewport]").boundingBox();
await clickFirst(page, '[data-desk-tool="rectangle"]');
const from = { x: vp.x + 300, y: vp.y + 300 };
await page.mouse.move(from.x, from.y);
await page.mouse.down();
await page.mouse.move(from.x + 120, from.y + 90, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(250);
await clickFirst(page, '[data-desk-tool="select"]');

const id = await page.locator("[data-shape-id]").first().getAttribute("data-shape-id");
const box = () => page.locator(`[data-shape-id="${id}"]`).boundingBox();
const zoomText = await page.locator("[data-zoom-readout], [data-zoom-value]").first().innerText().catch(() => "?");
console.log("zoom readout:", zoomText.replace(/\s+/g, " "));
const b0 = await box();
await page.mouse.click(b0.x + b0.width / 2, b0.y + 4);
await page.waitForTimeout(200);
console.log("handles:", await page.locator("[data-handle]").count());

page.on("console", (msg) => {
  if (msg.text().startsWith("DBG")) console.log("   ", msg.text());
});
await page.evaluate(() => {
  window.__plotDebug = true;
});

const moveBy = async (steps) => {
  const b = await box();
  // The left edge a third of the way down: on the stroke, clear of the corner
  // handles, the edge-midpoint handles and the rotate handle above the top.
  const start = { x: b.x + 7, y: b.y + b.height / 3 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  if (steps === 0) {
    await page.mouse.move(start.x + 60, start.y);
  } else {
    await page.mouse.move(start.x + 60, start.y, { steps });
  }
  await page.mouse.up();
  await page.waitForTimeout(220);
  const after = await box();
  console.log(`steps=${steps}: 60 px drag moved ${Math.round(after.x - b.x)} px`);
};
await moveBy(0);
await moveBy(1);
await moveBy(6);
await moveBy(20);
await browser.close();
