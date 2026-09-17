import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(700);
console.log(await page.evaluate(() => {
  const look = (sel) => {
    const node = document.querySelector(sel);
    if (!node) return `${sel}: missing`;
    const s = getComputedStyle(node);
    const b = node.getBoundingClientRect();
    return `${sel}: bg=${s.backgroundColor} color=${s.color} border=${s.borderColor} ws=${s.whiteSpace} overflow=${s.overflow} h=${Math.round(b.height)} scrollH=${node.scrollHeight} text="${(node.textContent ?? "").trim().slice(0, 60)}"`;
  };
  return [
    look(".title-project"),
    look(".title-bar .btn-primary"),
    look("[data-selection-section] .empty-line"),
    look("[data-selection-section]"),
  ];
}));
await browser.close();
