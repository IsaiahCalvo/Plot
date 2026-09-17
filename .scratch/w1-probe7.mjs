import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(600);

const dump = async (label) =>
  console.log(label, await page.evaluate(() => {
    const frame = document.querySelector("[data-app-frame]");
    const drawer = document.querySelector(".phone-drawer");
    const rect = drawer?.getBoundingClientRect();
    const menu = document.querySelector("[data-tab-menu]");
    return {
      phoneOpen: frame?.dataset.phoneOpen,
      classes: frame?.className,
      drawer: drawer ? `${getComputedStyle(drawer).display} ${Math.round(rect.width)}×${Math.round(rect.height)} at ${Math.round(rect.x)},${Math.round(rect.y)}` : "missing",
      tabMenu: menu ? `hidden=${menu.hidden} display=${getComputedStyle(menu).display}` : "missing",
      stops: [...document.querySelectorAll(".phone-bottom [data-phone-stop]")].map((n) => n.dataset.phoneStop),
    };
  }));

await dump("before:");
await page.click('.phone-bottom [data-phone-stop="sheets"]');
await page.waitForTimeout(400);
await dump("after sheets:");

await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(400);
await page.click(".sheet-tab-strip [data-sheet-tab]", { button: "right" });
await page.waitForTimeout(400);
await dump("after right-click tab:");
await browser.close();
