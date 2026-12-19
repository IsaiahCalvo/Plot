// A performance trace of one step: main-thread time by kind (script, style, layout, paint).
//   STEPS_FILE=/abs/steps.mjs node scripts/perf/click-trace.mjs http://localhost:8811/
// steps.mjs default-exports async ({ page, trace }) and calls trace(label, run) around the step.
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(1500);
const KINDS = { FunctionCall: "script", EvaluateScript: "script", EventDispatch: "script", TimerFire: "script", FireAnimationFrame: "script", RunMicrotasks: "script", UpdateLayoutTree: "style", RecalculateStyles: "style", Layout: "layout", Paint: "paint", PrePaint: "paint", Layerize: "paint", UpdateLayer: "paint", "Commit": "paint", ParseHTML: "parse", MinorGC: "gc", MajorGC: "gc" };
async function trace(label, run, settle = 500) {
  await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "blink.user_timing"] });
  await page.evaluate(() => performance.mark("step-start"));
  await run();
  await page.waitForTimeout(settle);
  const buf = await browser.stopTracing();
  const events = JSON.parse(buf.toString()).traceEvents;
  const start = events.find((e) => e.name === "step-start")?.ts ?? 0;
  const main = events.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain" && events.some((x) => x.pid === e.pid && x.name === "step-start"));
  const sum = {};
  let task = 0, longest = 0;
  // Only top-level slices per kind: nested ones of the same kind are inside their parent.
  const open = [];
  for (const e of events.filter((e) => main && e.pid === main.pid && e.tid === main.tid && e.ph === "X" && e.ts >= start).sort((a, b) => a.ts - b.ts)) {
    if (e.name === "RunTask") { task += e.dur / 1000; longest = Math.max(longest, e.dur / 1000); continue; }
    const kind = KINDS[e.name];
    if (!kind) continue;
    while (open.length && open.at(-1).end <= e.ts) open.pop();
    if (!open.some((o) => o.kind === kind)) sum[kind] = (sum[kind] ?? 0) + e.dur / 1000;
    open.push({ kind, end: e.ts + e.dur });
  }
  console.log(`${label}: busy ${task.toFixed(0)} ms, longest task ${longest.toFixed(0)} ms | ${Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(", ")}`);
}
await (await import(process.env.STEPS_FILE)).default({ page, trace });
await browser.close();
