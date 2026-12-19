// CPU profile of one step, top functions by total and self time, plus layout/style time from a trace.
//   STEPS_FILE=/abs/steps.mjs node scripts/perf/click-profile.mjs http://localhost:8812/
// steps.mjs default-exports async ({ page, profile }) and calls profile(label, run) around the step.
import { chromium } from "playwright";
const [base = "http://localhost:8812/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(1500);
const cdp = await page.context().newCDPSession(page);
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 100 });
async function profile(label, run, settle = 500) {
  await cdp.send("Profiler.start");
  const t0 = Date.now();
  await run();
  await page.waitForTimeout(settle);
  const { profile: p } = await cdp.send("Profiler.stop");
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const self = new Map();
  const dt = p.timeDeltas;
  const hits = new Map();
  p.samples.forEach((id, i) => hits.set(id, (hits.get(id) ?? 0) + (dt[i + 1] ?? 0) / 1000));
  const total = new Map();
  const name = (n) => `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").pop()}:${n.callFrame.lineNumber + 1}`;
  for (const [id, ms] of hits) {
    const n = byId.get(id);
    if (["(idle)", "(program)"].includes(n.callFrame.functionName)) continue;
    self.set(name(n), (self.get(name(n)) ?? 0) + ms);
    const seen = new Set();
    for (let cur = id; cur; cur = parent.get(cur)) {
      const k = name(byId.get(cur));
      if (seen.has(k)) continue;
      seen.add(k);
      total.set(k, (total.get(k) ?? 0) + ms);
    }
  }
  const busy = [...self.values()].reduce((a, b) => a + b, 0) + (self.get("(garbage collector) :0") ?? 0) * 0;
  console.log(`\n== ${label}: busy ${busy.toFixed(0)} ms in ${Date.now() - t0} ms`);
  console.log("-- total");
  for (const [k, v] of [...total].sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOP ?? 30))) console.log(v.toFixed(1).padStart(7), k);
  console.log("-- self");
  for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(v.toFixed(1).padStart(7), k);
}
await (await import(process.env.STEPS_FILE)).default({ page, profile });
await browser.close();
