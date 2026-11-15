// usage: node walk.mjs "<job folder>" "<plt name>" outdir sheet1,sheet2,...
import { chromium } from "/home/user/Plot/node_modules/playwright/index.mjs";
import { startWalkServer } from "/home/user/Plot/scripts/lib/walk-env.mjs";
const [job, plt, out, list] = process.argv.slice(2);
const sheets = list.split(",");
async function findTab(page, name) {
  const all = page.getByText(name, { exact: true });
  const n = await all.count();
  for (let i = 0; i < n; i++) { const b = await all.nth(i).boundingBox(); if (b && b.y < 40 && b.y > 0) return all.nth(i); }
  return null;
}
const server = await startWalkServer();
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(job + "/" + plt)}`);
await page.waitForTimeout(9000);
for (const name of sheets) {
  const tab = await findTab(page, name);
  if (!tab) { console.log("no tab", name); continue; }
  await tab.click(); await page.waitForTimeout(20000);
  await page.screenshot({ path: `${out}/desk-${name}.png` }); console.log("shot", name);
}
console.log("ERRORS", JSON.stringify(errors.slice(0, 10)));
await browser.close(); await server.stop?.(); process.exit(0);
