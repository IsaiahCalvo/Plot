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
  const frame = document.querySelector("[data-app-frame]");
  const style = getComputedStyle(frame);
  return {
    classes: frame.className,
    parent: frame.parentElement?.id + " " + frame.parentElement?.className,
    areas: style.gridTemplateAreas,
    cols: style.gridTemplateColumns,
    children: [...frame.children].map((node) => {
      const s = getComputedStyle(node);
      const b = node.getBoundingClientRect();
      return `${node.tagName}.${node.className} area=${s.gridArea} display=${s.display} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)}`;
    }),
  };
}));
await browser.close();
