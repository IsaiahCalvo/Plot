import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const page = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((item) => item.url().includes("/app/model/"));
if (!page) {
  throw new Error("model page missing");
}
const dock = await page.evaluate(() => {
  const height = window.innerHeight;
  const nodes = [...document.querySelectorAll("button, [role='button']")];
  return nodes
    .map((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.width < 2 || rect.bottom < height - 180) {
        return null;
      }
      const name = (node.getAttribute("aria-label") || node.getAttribute("title") || node.textContent || "")
        .replace(/\s+/g, " ")
        .trim();
      return `${Math.round(rect.x)},${Math.round(rect.y)} ${name || node.className.toString().slice(0, 40)}`;
    })
    .filter(Boolean);
});
console.log(dock.join("\n"));
process.exit(0);
