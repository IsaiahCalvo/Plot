import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(700);
console.log(await page.evaluate(() => {
  const box = (sel) => {
    const node = document.querySelector(sel);
    if (!node) return `${sel}: missing`;
    const b = node.getBoundingClientRect();
    return `${sel}: ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)}`;
  };
  const frame = document.querySelector("[data-app-frame]");
  const style = getComputedStyle(frame);
  return {
    frame: `${style.display} cols=${style.gridTemplateColumns} rows=${style.gridTemplateRows}`,
    boxes: [
      box("[data-app-frame]"),
      box("[data-region='desk']"),
      box("[data-desk]"),
      box(".sheet-paper"),
      box(".paper"),
      box("[data-region='left-rail']"),
      box("[data-region='right-rail']"),
    ],
  };
}));
await browser.close();
