import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const out = ".scratch/compare";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function shot(name, url, waitMs = 4000) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
  console.log(name, page.url(), await page.title());
}

await shot("rayon", "https://www.rayon.design/app/model/e1616872-db74-4ff9-bf1c-f2e79ca6a935?token=rayon-template", 6000);
await shot("drawio", "https://app.diagrams.net/?splash=0&ui=min", 5000);
await browser.close();
