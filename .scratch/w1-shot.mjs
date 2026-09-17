import { chromium } from "playwright";

const width = Number(process.argv[2] ?? 1440);
const height = Number(process.argv[3] ?? 900);
const name = process.argv[4] ?? `look-${width}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.mouse.move(width / 2, height - 4);
await page.waitForTimeout(800);
await page.screenshot({ path: `docs/ui/build-v2/w1/${name}.png` });
await browser.close();
console.log(`docs/ui/build-v2/w1/${name}.png`);
