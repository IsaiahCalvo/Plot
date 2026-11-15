// usage: node zoom.mjs job plt out sheet fx fy clicks   (fx,fy fraction of desk paper box 53,46,1327,868)
import { chromium } from "/home/user/Plot/node_modules/playwright/index.mjs";
import { startWalkServer } from "/home/user/Plot/scripts/lib/walk-env.mjs";
const [job, plt, out, specs] = process.argv.slice(2);
async function findTab(page, name) {
  const all = page.getByText(name, { exact: true });
  const n = await all.count();
  for (let i = 0; i < n; i++) { const b = await all.nth(i).boundingBox(); if (b && b.y < 40 && b.y > 0) return all.nth(i); }
  return null;
}
const server = await startWalkServer();
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(job + "/" + plt)}`);
await page.waitForTimeout(9000);
for (const spec of specs.split(";")) {
  const [sheet, fx, fy, clicks, tag] = spec.split(",");
  await (await findTab(page, sheet)).click(); await page.waitForTimeout(15000);
  const box = await page.evaluate(() => { const e=[...document.querySelectorAll('*')].find(x=>0); return null; });
  const x = 53 + (+fx) * 1274, y = 46 + (+fy) * 822;
  await page.mouse.move(x, y);
  await page.keyboard.down("Control"); for (let i = 0; i < +clicks; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(150); } await page.keyboard.up("Control");
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/zoom-${sheet}-${tag||'a'}.png`, clip: { x: 50, y: 40, width: 1280, height: 830 } });
  await page.keyboard.down("Control"); for (let i = 0; i < +clicks; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(150); } await page.keyboard.up("Control");
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${out}/zoomback-${sheet}-${tag||'a'}.png` });
  const z = await page.evaluate(() => document.body.innerText.match(/\d+%/g)?.slice(-1)[0]);
  console.log("zoom", sheet, z);
}
await browser.close(); await server.stop?.(); process.exit(0);
