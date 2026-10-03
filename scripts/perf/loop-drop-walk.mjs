// Loop drop timing on a busy plan (BUGHUNT-3, finding 8). Serve a built test
// site (npm run site:build), then:
//   python3 -m http.server 8732 --directory dist-site
//   node scripts/perf/loop-drop-walk.mjs http://localhost:8732 [drops]
// Arms the Camera Block in Loop and drops cameras in a grid on the sample
// school's B1 until it holds about 230 Devices. Each drop's time is the
// browser's Event Timing for the pointerdown (handler and the paint after
// it). The main-thread total adds every long animation frame of the last 40
// drops, so work after the click (a second paint, the backup copy) counts too.
import { chromium } from "playwright";
import { openStencil, viewportMapper } from "../lib/site-walk-kit.mjs";

const [base, dropsArg] = process.argv.slice(2);
if (!base) throw new Error("Usage: node scripts/perf/loop-drop-walk.mjs <base url> [drops]");
const drops = Number(dropsArg ?? 190);
const LAST = 40;

const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const w = window;
  w.__drops = [];
  w.__frames = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (entry.name === "pointerdown") w.__drops.push(entry.duration);
  }).observe({ type: "event", durationThreshold: 16, buffered: false });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) w.__frames.push({ at: entry.startTime, ms: entry.duration });
  }).observe({ type: "long-animation-frame", buffered: false });
});
await openStencil(page);
await page.locator('[data-block-id="block-c"] >> visible=true').first().click();
await page.waitForTimeout(300);
const vp = await viewportMapper(page);
let lastStart = 0;
for (let i = 0; i < drops; i += 1) {
  if (i === drops - LAST) lastStart = await page.evaluate(() => performance.now());
  const p = vp.at(2 + (i % 19) * 1.1, 2 + Math.floor(i / 19) * 1.3);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(60);
}
await page.waitForTimeout(2500);
const count = await page.locator("[data-device-id][data-block-id]").count();
const all = await page.evaluate(() => window.__drops);
const frames = await page.evaluate(() => window.__frames);
const busy = frames.filter((item) => item.at >= lastStart).reduce((sum, item) => sum + item.ms, 0);
const last = all.slice(-LAST).sort((a, b) => a - b);
const at = (q) => last[Math.min(last.length - 1, Math.floor(q * last.length))];
console.log(JSON.stringify({ devicesOnScreen: count, median: at(0.5), p90: at(0.9), worst: last.at(-1), mainThreadMsPerDrop: Math.round(busy / LAST) }));
await browser.close();
