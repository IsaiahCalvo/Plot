import { chromium } from "playwright";
import { clickFirst } from "../scripts/lib/chrome-doors.mjs";

const base = "http://127.0.0.1:5410";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("ERROR:", e.message));
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
await page.fill("#job-folder", `rot2-${Date.now()}`);
await page.fill("#project-name", "Rotate probe two");
await page.click("#create");
await page.waitForTimeout(400);
await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(400);

const drag = async (from, to) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(200);
};

await clickFirst(page, '[data-desk-tool="rectangle"]');
const vp = await page.locator("[data-viewport]").boundingBox();
const from = { x: vp.x + vp.width / 2 - 60, y: vp.y + vp.height / 2 - 50 };
await drag(from, { x: from.x + 120, y: from.y + 100 });
await clickFirst(page, '[data-desk-tool="select"]');
const box = await page.locator("[data-shape-id]").first().boundingBox();
await page.mouse.click(box.x + box.width / 2, box.y + 1);
await page.waitForTimeout(220);

const id = await page.locator("[data-shape-id]").first().getAttribute("data-shape-id");
const mark = () => page.locator(`[data-shape-id="${id}"]`).innerHTML();
const handleBox = (name) => page.locator(`[data-handle="${name}"]`).first().boundingBox();

// Resize by a corner first, exactly as the QA run does.
const corner = await handleBox("tl");
await drag({ x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 }, { x: corner.x - 50, y: corner.y - 40 });
console.log("after resize:", (await mark()).slice(0, 90));
const mtr = await handleBox("mtr");
console.log("mtr:", JSON.stringify(mtr));
const before = await mark();
await drag({ x: mtr.x + mtr.width / 2, y: mtr.y + mtr.height / 2 }, { x: mtr.x + 90, y: mtr.y + 70 });
const after = await mark();
console.log("changed:", before !== after);
console.log("after rotate:", after.slice(0, 90));
await browser.close();
