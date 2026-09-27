import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const server = await startWalkServer();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on("pageerror", (e) => console.log("PAGE ERROR:", String(e).slice(0, 300)));
await page.goto(server.baseUrl, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.locator("[data-empty-create] >> visible=true").first().click();
await page.locator("#job-folder").fill(`xls-${Date.now()}`);
await page.locator("#project-name").fill("Excel Probe");
await page.locator("#create").click();
await page.waitForTimeout(800);
await page.locator('.phone-bottom [data-phone-stop="sheets"]').first().click();
await page.waitForTimeout(200);
await page.locator('[data-add-sheet="B"] >> visible=true').first().click();
await page.waitForTimeout(1000);

// open the Camera schedule the way the phone offers it
const open = page.locator('[data-open-schedule="camera"] >> visible=true');
console.log("schedule openers visible:", await open.count());
if ((await open.count()) === 0) {
  await page.locator('.phone-bottom [data-phone-stop="layers"]').first().click();
  await page.waitForTimeout(250);
  const tab = page.locator('[data-rail-tab="schedules"] >> visible=true');
  console.log("schedule tab:", await tab.count());
  if ((await tab.count()) > 0) {
    await tab.first().click();
    await page.waitForTimeout(200);
  }
}
await page.locator('[data-open-schedule="camera"] >> visible=true').first().click();
await page.waitForTimeout(400);
console.log("dock:", await page.locator('[data-schedule="camera"]').count());
console.log(
  "export button:",
  await page.locator("[data-export-schedule-xlsx]").evaluateAll((nodes) =>
    nodes.map((n) => {
      const b = n.getBoundingClientRect();
      return `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)} vis=${getComputedStyle(n).visibility} disp=${getComputedStyle(n).display}`;
    }),
  ),
);
await page.screenshot({ path: ".scratch/phone-schedule.png" });
await browser.close();
await server.stop();
