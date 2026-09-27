import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

await mkdir(".scratch/compare", { recursive: true });
const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
const pages = browser.contexts().flatMap((context) => context.pages());
for (const page of pages) {
  const box = await page.evaluate(() => ({
    w: window.innerWidth,
    h: window.innerHeight,
    text: (document.body?.innerText || "").replace(/\n{2,}/g, "\n").slice(0, 2500),
  }));
  console.log("---", page.url());
  console.log("size", box.w, box.h);
  console.log(box.text);
  if (box.w > 0 && box.h > 0) {
    const name = page.url().startsWith("http") ? "rayon-app.png" : "rayon-shell.png";
    await page.screenshot({ path: `.scratch/compare/${name}` });
    console.log("shot", name);
  }
}
await browser.disconnect();
