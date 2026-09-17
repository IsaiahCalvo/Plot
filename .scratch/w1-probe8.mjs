import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(500);
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);

const state = async (label) =>
  console.log(label, await page.evaluate(() => {
    const frame = document.querySelector("[data-app-frame]");
    return {
      open: frame?.dataset.phoneOpen,
      bottoms: document.querySelectorAll(".phone-bottom").length,
      sheetsButtons: [...document.querySelectorAll('[data-phone-stop="sheets"]')].map((n) => {
        const b = n.getBoundingClientRect();
        return `${n.className} ${Math.round(b.width)}×${Math.round(b.height)}`;
      }),
    };
  }));

await state("after resize:");
await page.click('.phone-bottom [data-phone-stop="sheets"]');
await page.waitForTimeout(400);
await state("after click sheets:");
await page.click('.phone-bottom [data-phone-stop="stencil"]');
await page.waitForTimeout(400);
await state("after click stencil:");
await page.click('.phone-bottom [data-phone-stop="sheets"]');
await page.waitForTimeout(400);
await state("after click sheets again:");
await browser.close();
