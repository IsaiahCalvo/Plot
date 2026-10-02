// How long Viewport mode and a Sheet switch take on the built test site
// (BUGHUNT-1, finding 11), by the browser's own Event Timing: from the input
// to the next frame on screen. Build and serve the site first:
//   npm run site:build && python3 -m http.server 8732 --directory dist-site
//   node scripts/perf/sheet-switch-walk.mjs http://localhost:8732
// 1440 x 900, the Sample School after ?reset. Prints JSON; exits 1 past budget.
import { chromium } from "playwright";

const [base, budgetArg = "100"] = process.argv.slice(2);
if (!base) throw new Error("Usage: node scripts/perf/sheet-switch-walk.mjs <base url> [budget ms]");
const budget = Number(budgetArg);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(2500);
await page.evaluate(() => {
  window.__events = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) window.__events.push({ name: entry.name, duration: entry.duration });
  }).observe({ type: "event", durationThreshold: 16, buffered: false });
});
/** The longest event of this kind since the last call, once its frame is on screen. */
const longest = async (name) => {
  await page.waitForTimeout(400);
  return page.evaluate((kind) => {
    const hit = window.__events.filter((entry) => entry.name === kind);
    window.__events = [];
    return hit.reduce((max, entry) => Math.max(max, entry.duration), 0);
  }, name);
};
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const middle = await page.evaluate(() => {
  const box = document.querySelector("[data-viewport]").getBoundingClientRect();
  return { x: box.left + box.width * 0.35, y: box.top + box.height * 0.5 };
});
const enter = [];
const exit = [];
for (let i = 0; i < 5; i += 1) {
  await page.mouse.dblclick(middle.x, middle.y);
  enter.push(await longest("dblclick"));
  await page.keyboard.press("Escape");
  exit.push(await longest("keydown"));
}
// Each Sheet once, then back to each: the second visit reads what the first left.
const first = {};
const again = {};
for (const [i, id] of ["C1", "H2", "G1", "B1", "C1", "H2", "G1", "B1"].entries()) {
  await page.click(`[data-sheet-tab="${id}"]`);
  (i < 4 ? first : again)[id] = await longest("click");
}
const result = { enterMedian: median(enter), exitMedian: median(exit), enter, exit, firstVisit: first, switchBack: again, errors };
console.log(JSON.stringify(result, null, 1));
await browser.close();
const worst = Math.max(result.enterMedian, result.exitMedian, ...Object.values(again));
process.exit(errors.length || worst >= budget ? 1 : 0);
