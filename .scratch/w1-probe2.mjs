import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.setViewportSize({ width: 1024, height: 800 });
await page.waitForTimeout(600);
console.log(await page.evaluate(() => {
  const button = document.querySelector('.rail-right .rail-strip [data-toggle-rail="right"]');
  const r = button.getBoundingClientRect();
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  const hit = document.elementFromPoint(cx, cy);
  const describe = (node) => (node ? `${node.tagName}.${node.className} ${JSON.stringify(node.dataset ?? {})}` : "nothing");
  return {
    button: `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}×${Math.round(r.height)}`,
    point: [Math.round(cx), Math.round(cy)],
    hit: describe(hit),
    hitChain: document.elementsFromPoint(cx, cy).slice(0, 5).map(describe),
    strips: [...document.querySelectorAll(".rail-strip")].map((node) => {
      const b = node.getBoundingClientRect();
      return `${node.parentElement.className} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)}`;
    }),
    rails: [...document.querySelectorAll(".rail")].map((node) => {
      const b = node.getBoundingClientRect();
      return `${node.className} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)}`;
    }),
  };
}));
await browser.close();
