import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const page = browser
  .contexts()
  .flatMap((context) => context.pages())
  .find((item) => item.url().includes("/app/model/"));
if (!page) {
  throw new Error("model page missing");
}
const names = await page.evaluate(() => {
  const height = window.innerHeight;
  const nodes = [...document.querySelectorAll("button")].filter((node) => {
    const rect = node.getBoundingClientRect();
    return rect.y > height - 160 && rect.x > 200 && rect.width > 8;
  });
  return nodes.slice(0, 8).map((node) => {
    const rect = node.getBoundingClientRect();
    return {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      attrs: [...node.attributes].map((attr) => `${attr.name}=${attr.value.slice(0, 60)}`),
      html: node.innerHTML.replace(/\s+/g, " ").slice(0, 180),
    };
  });
});
console.log(JSON.stringify(names, null, 2));
process.exit(0);
