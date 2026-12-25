import { chromium } from "/home/user/Plot/node_modules/playwright/index.mjs";
import { startWalkServer } from "/home/user/Plot/scripts/lib/walk-env.mjs";
const server = await startWalkServer();
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent("Saddle River/Saddle River Day School.plt")}`);
await page.waitForTimeout(6000);
await page.screenshot({ path: "/tmp/claude-0/sr/desk-1.png" });
const text = await page.evaluate(() => document.body.innerText.slice(0, 1500));
console.log(text.replace(/\n+/g, " | ").slice(0, 1200));
console.log("ERRORS", errors.slice(0, 10));
for (const name of ["B02", "B03", "V01"]) {
  const tab = page.getByText(name, { exact: true }).first();
  if (await tab.count()) { await tab.click(); await page.waitForTimeout(2500); await page.screenshot({ path: `/tmp/claude-0/sr/desk-${name}.png` }); console.log("shot", name); }
  else console.log("no tab", name);
}
await browser.close();
await server.stop?.();
process.exit(0);
