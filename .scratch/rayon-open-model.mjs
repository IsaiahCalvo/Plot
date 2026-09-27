import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const page = browser.contexts().flatMap((context) => context.pages()).find((item) => item.url().includes("/app/files"));
if (!page) {
  throw new Error("files page missing");
}
const card = page.getByText("Copy of Onboarding model", { exact: false }).first();
await card.click({ timeout: 8000 });
await page.waitForTimeout(2500);
const next = await page.evaluate(() => ({
  url: location.href,
  w: window.innerWidth,
  h: window.innerHeight,
  text: (document.body?.innerText || "").replace(/\n{2,}/g, "\n").slice(0, 3500),
}));
console.log(next.url, next.w, next.h);
console.log(next.text);
process.exit(0);
