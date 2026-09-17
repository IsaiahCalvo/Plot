import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.mouse.move(700, 880);
await page.waitForTimeout(900);
await page.screenshot({ path: "docs/ui/build-v2/w1/crop-title-tool.png", clip: { x: 0, y: 0, width: 1440, height: 96 } });
await page.screenshot({ path: "docs/ui/build-v2/w1/crop-right-rail.png", clip: { x: 1152, y: 92, width: 288, height: 320 } });
await page.screenshot({ path: "docs/ui/build-v2/w1/crop-status.png", clip: { x: 0, y: 866, width: 1440, height: 34 } });
await browser.close();
console.log("cropped");
