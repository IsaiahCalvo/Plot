import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const page = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((item) => item.url().includes("/app/model/"));
if (!page) {
  throw new Error("model page missing");
}
const names = await page.evaluate(() =>
  [...document.querySelectorAll("[data-test]")]
    .map((node) => node.getAttribute("data-test"))
    .filter((name) => name && (name.startsWith("command-") || name.startsWith("panel-"))),
);
console.log([...new Set(names)].join("\n"));
process.exit(0);
