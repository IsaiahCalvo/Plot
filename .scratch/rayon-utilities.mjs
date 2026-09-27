import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const model = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((item) => item.url().includes("/app/model/"));
if (!model) throw new Error("model page missing");
const box = await model.locator("[data-test='command-utilities']").boundingBox();
if (!box) throw new Error("no utilities");
await model.mouse.click(box.x + box.width / 2, box.y + 12);
await model.waitForTimeout(400);
const menu = await model.evaluate(() =>
  [...document.querySelectorAll("[role='menuitem']")]
    .map((node) => (node.textContent || "").replace(/\s+/g, " ").trim())
    .filter(Boolean),
);
console.log(menu.join("\n") || "none");
await model.keyboard.press("Escape");
process.exit(0);
