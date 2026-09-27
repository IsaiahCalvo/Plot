import { chromium } from "playwright";
import { clickFirst } from "../scripts/lib/chrome-doors.mjs";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:5410", { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
await page.fill("#job-folder", `marks-${Date.now()}`);
await page.fill("#project-name", "Marks probe");
await page.click("#create");
await page.waitForTimeout(400);
await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(400);

const drag = async (from, to) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(180);
};
const vp = await page.locator("[data-viewport]").boundingBox();
let step = 0;
for (const tool of ["line", "arrow", "rectangle", "circle"]) {
  await clickFirst(page, `[data-desk-tool="${tool}"]`);
  const from = { x: vp.x + 140 + step * 150, y: vp.y + 200 };
  await drag(from, { x: from.x + 90, y: from.y + 70 });
  step += 1;
}
await clickFirst(page, '[data-desk-tool="select"]');
const marks = await page.locator("[data-shape-id]").all();
for (let i = 0; i < marks.length; i += 1) {
  const html = await marks[i].innerHTML();
  const box = await marks[i].boundingBox();
  console.log(i, (await marks[i].getAttribute("data-shape-kind")) ?? "?", html.slice(0, 40).replace(/\s+/g, " "), JSON.stringify(box));
}
const rect = marks[2];
const box = await rect.boundingBox();
await page.mouse.click(box.x + box.width / 2, box.y + 1);
await page.waitForTimeout(250);
console.log("handles after top-edge click:", await page.locator("[data-handle]").count());
await page.mouse.click(box.x + box.width / 2, box.y + 30);
await page.waitForTimeout(250);
console.log("handles after inset click:", await page.locator("[data-handle]").count());
await browser.close();
