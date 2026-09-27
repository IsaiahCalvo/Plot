import { chromium } from "playwright";
import { clickFirst } from "../scripts/lib/chrome-doors.mjs";

const base = "http://127.0.0.1:5410";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => console.log("PAGE:", m.text()));
page.on("pageerror", (e) => console.log("ERROR:", e.message));
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await page.click("[data-empty-create]");
await page.fill("#job-folder", `rot-${Date.now()}`);
await page.fill("#project-name", "Rotate probe");
await page.click("#create");
await page.waitForTimeout(400);
await clickFirst(page, '[data-add-sheet="B"]');
await page.waitForSelector("[data-desk='sheet']");
await page.waitForTimeout(400);

await clickFirst(page, '[data-desk-tool="rectangle"]');
const vp = await page.locator("[data-viewport]").boundingBox();
const from = { x: vp.x + vp.width / 2 - 60, y: vp.y + vp.height / 2 - 50 };
await page.mouse.move(from.x, from.y);
await page.mouse.down();
await page.mouse.move(from.x + 120, from.y + 100, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(250);
await clickFirst(page, '[data-desk-tool="select"]');
const box = await page.locator("[data-shape-id]").first().boundingBox();
await page.mouse.click(box.x + box.width / 2, box.y + 1);
await page.waitForTimeout(250);

const state = () =>
  page.evaluate(() => {
    const g = document.querySelector("[data-shape-id]");
    return {
      handles: [...document.querySelectorAll("[data-handle]")].map((n) => n.getAttribute("data-handle")),
      kinds: [...g.children].map((n) => n.tagName),
      first: g.querySelector("rect, path, polyline")?.getAttribute("d") ?? g.querySelector("rect")?.getAttribute("x"),
    };
  });
console.log("selected:", JSON.stringify(await state()));
const mtr = await page.locator('[data-handle="mtr"]').first().boundingBox().catch(() => null);
console.log("mtr box:", JSON.stringify(mtr));
if (mtr) {
  await page.mouse.move(mtr.x + mtr.width / 2, mtr.y + mtr.height / 2);
  await page.mouse.down();
  for (const step of [20, 45, 70, 90]) {
    await page.mouse.move(mtr.x + step, mtr.y + step * 0.8, { steps: 3 });
    await page.waitForTimeout(60);
  }
  console.log("mid drag:", JSON.stringify(await state()));
  await page.mouse.up();
  await page.waitForTimeout(250);
  console.log("after:", JSON.stringify(await state()));
}
await browser.close();
