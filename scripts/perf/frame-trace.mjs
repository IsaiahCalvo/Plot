// Where one step's time goes on every thread, from the input to the frame on screen.
//   STEPS_FILE=/abs/steps.mjs node scripts/perf/frame-trace.mjs http://localhost:8812/
import { chromium } from "playwright";
const [base = "http://localhost:8812/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(2500);
async function trace(label, run, settle = 700) {
  await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "blink.user_timing", "cc", "gpu", "viz", "benchmark", "disabled-by-default-devtools.timeline.frame"] });
  await page.evaluate(() => performance.mark("step-start"));
  await run();
  await page.waitForTimeout(settle);
  const events = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
  const mark = events.find((e) => e.name === "step-start");
  const threads = new Map(events.filter((e) => e.name === "thread_name").map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const input = events.find((e) => e.ph === "X" && e.name === "EventDispatch" && /click|keydown|pointerup/.test(e.args?.data?.type ?? "") && e.ts >= mark.ts);
  const t0 = input ? input.ts : mark.ts;
  const sum = new Map();
  for (const e of events) {
    if (e.ph !== "X" || e.ts < t0 || e.ts > t0 + 400000 || !e.dur) continue;
    const k = `${threads.get(`${e.pid}:${e.tid}`) ?? e.tid} | ${e.name}`;
    sum.set(k, (sum.get(k) ?? 0) + e.dur / 1000);
  }
  console.log(`\n== ${label}`);
  for (const [k, v] of [...sum].sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOP ?? 18))) console.log(v.toFixed(1).padStart(7), k);
  // The pipeline in order: when each stage of the frame after the input ran.
  const stages = ["EventDispatch", "Paint", "Commit", "RasterTask", "Display::DrawAndSwap", "Graphics.Pipeline.DrawAndSwap", "PipelineReporter"];
  const seen = events.filter((e) => e.ts >= t0 && e.ts < t0 + 400000 && (e.ph === "X" || e.ph === "b") && stages.includes(e.name)).sort((a, b) => a.ts - b.ts);
  console.log(seen.slice(0, 40).map((e) => `${e.name}@${((e.ts - t0) / 1000).toFixed(0)}+${((e.dur ?? 0) / 1000).toFixed(0)}`).join("  "));
}
await (await import(process.env.STEPS_FILE)).default({ page, trace });
await browser.close();
