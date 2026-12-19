// Which CSS selectors cost the most during one step's style recalcs (Chrome's selector stats).
//   STEPS_FILE=/abs/steps.mjs node scripts/perf/selector-stats.mjs http://localhost:8811/
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(2500);
const total = new Map();
async function trace(label, run, settle = 500) {
  await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-blink.debug"] });
  await run();
  await page.waitForTimeout(settle);
  const events = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
  for (const e of events) {
    const stats = e.args?.selector_stats?.selector_timings;
    if (!stats) continue;
    for (const s of stats) {
      const k = s.selector;
      const t = total.get(k) ?? { us: 0, attempts: 0, matches: 0, fast: 0 };
      t.us += s["elapsed (us)"]; t.attempts += s.match_attempts; t.matches += s.match_count; t.fast += s.fast_reject_count;
      total.set(k, t);
    }
  }
}
await (await import(process.env.STEPS_FILE)).default({ page, trace });
const rows = [...total].sort((a, b) => b[1].us - a[1].us);
console.log("all selectors ms:", (rows.reduce((s, [, t]) => s + t.us, 0) / 1000).toFixed(1));
for (const [k, t] of rows.slice(0, Number(process.env.TOP ?? 25))) console.log((t.us / 1000).toFixed(2).padStart(7), String(t.attempts).padStart(7), String(t.matches).padStart(6), k.slice(0, 150));
await browser.close();
