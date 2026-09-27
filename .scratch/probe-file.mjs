import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const server = await startWalkServer();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => {
  if (m.type() === "error") console.log("console error:", m.text().slice(0, 200));
});
const job = `probe-${Date.now()}`;
await page.goto(server.baseUrl, { waitUntil: "networkidle" });
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });

async function create(name) {
  await page.locator("[data-empty-create] >> visible=true").first().click();
  await page.locator("#job-folder").fill(job);
  await page.locator("#project-name").fill(name);
  await page.locator("#create").click();
  await page.waitForTimeout(800);
}

await create("Probe A");
await page.evaluate(() => sessionStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='empty']");
await create("Probe B");

await page.locator('[data-toggle-chrome="file"] >> visible=true').first().click();
await page.waitForTimeout(200);
console.log("popover open:", await page.locator(".file-popover").isVisible());
await page.locator("[data-open-another] >> visible=true").first().click();
for (const wait of [300, 800, 2000]) {
  await page.waitForTimeout(wait);
  console.log(
    `after ${wait}ms · dialog=${await page.locator("[data-open-dialog]").count()} · paths=${await page.locator("[data-open-dialog] [data-open-path]").count()}`,
  );
}
console.log("api:", await page.evaluate(async () => (await fetch("/api/plots")).text().then((t) => t.slice(0, 300))));
await browser.close();
await server.stop();
