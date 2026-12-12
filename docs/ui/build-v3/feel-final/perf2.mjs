import { openJob, wait } from "./lib.mjs";
const { browser, page } = await openJob();
await page.evaluate(() => { window.__ev = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__ev.push([e.name, Math.round(e.processingEnd - e.processingStart), Math.round(e.duration)]))).observe({ type: "event", durationThreshold: 16 }); });
const out = [];
for (let i = 0; i < 6; i++) {
  await page.evaluate(() => { window.__ev = []; });
  await page.mouse.click(665, 302); await wait(page, 500);
  out.push(["device", await page.evaluate(() => window.__ev.filter((e) => e[0].startsWith("pointer")))]);
  await page.evaluate(() => { window.__ev = []; });
  await page.mouse.click(1000, 820); await wait(page, 500);
  out.push(["empty", await page.evaluate(() => window.__ev.filter((e) => e[0].startsWith("pointer")))]);
}
for (const o of out) console.log(JSON.stringify(o));
await browser.close();
