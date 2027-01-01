// Every main-thread task of one step over a few ms, in order, with what ran in it.
//   STEPS_FILE=/abs/steps.mjs node scripts/perf/task-trace.mjs http://localhost:8812/
import { chromium } from "playwright";
const [base = "http://localhost:8812/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(1500);
async function trace(label, run, settle = 600) {
  await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "blink.user_timing"] });
  await page.evaluate(() => performance.mark("step-start"));
  await run();
  await page.waitForTimeout(settle);
  const events = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
  const mark = events.find((e) => e.name === "step-start");
  const main = events.filter((e) => mark && e.pid === mark.pid && e.tid === mark.tid && e.ph === "X" && e.ts >= mark.ts).sort((a, b) => a.ts - b.ts);
  console.log(`\n== ${label}`);
  for (const task of main.filter((e) => e.name === "RunTask" && e.dur > (Number(process.env.MIN ?? 4)) * 1000)) {
    const inside = main.filter((e) => e.ts >= task.ts && e.ts + e.dur <= task.ts + task.dur && e !== task);
    const what = {};
    for (const e of inside) {
      const k = e.name === "FunctionCall" ? `fn ${e.args?.data?.functionName || "?"}:${e.args?.data?.lineNumber ?? ""}` : e.name === "TimerFire" || e.name === "FireAnimationFrame" || e.name === "EventDispatch" ? `${e.name}${e.args?.data?.type ? " " + e.args.data.type : ""}` : ["Layout", "UpdateLayoutTree", "Paint", "ParseHTML"].includes(e.name) ? e.name : null;
      if (k) what[k] = (what[k] ?? 0) + e.dur / 1000;
    }
    console.log(`+${((task.ts - mark.ts) / 1000).toFixed(0).padStart(4)} ms  ${(task.dur / 1000).toFixed(1).padStart(6)} ms  ${Object.entries(what).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(" | ")}`);
  }
}
await (await import(process.env.STEPS_FILE)).default({ page, trace });
await browser.close();
