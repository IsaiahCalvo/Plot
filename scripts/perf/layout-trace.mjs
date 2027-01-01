// Every style recalc and layout of one step, longest first, with the script line that forced it.
//   STEPS_FILE=/abs/steps.mjs node scripts/perf/layout-trace.mjs http://localhost:8812/
// steps.mjs default-exports async ({ page, trace }) and calls trace(label, run) around the step.
import { chromium } from "playwright";
const [base = "http://localhost:8812/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(1500);
async function trace(label, run, settle = 500) {
  await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.stack", "blink.user_timing"] });
  await page.evaluate(() => performance.mark("step-start"));
  await run();
  await page.waitForTimeout(settle);
  const events = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
  const mark = events.find((e) => e.name === "step-start");
  const rows = events.filter((e) => mark && e.pid === mark.pid && e.tid === mark.tid && e.ph === "X" && e.ts >= mark.ts && ["Layout", "UpdateLayoutTree", "RecalculateStyles"].includes(e.name));
  let sum = 0;
  const lines = rows.map((e) => {
    const stack = e.args?.beginData?.stackTrace ?? e.args?.data?.stackTrace ?? [];
    const top = stack.slice(0, 3).map((f) => `${f.functionName || "(anon)"}:${f.lineNumber}`).join(" < ") + (e.args?.elementCount ? ` [${e.args.elementCount} el]` : "") + (e.args?.beginData?.dirtyObjects ? ` [dirty ${e.args.beginData.dirtyObjects}/${e.args.beginData.totalObjects}]` : "");
    sum += e.dur / 1000;
    return { ms: e.dur / 1000, line: `${(e.dur / 1000).toFixed(1).padStart(6)} ${e.name.padEnd(16)} ${top || "(frame)"}` };
  });
  console.log(`\n== ${label}: ${rows.length} recalcs/layouts, ${sum.toFixed(0)} ms`);
  for (const l of lines) if (l.ms >= Number(process.env.MIN ?? 1)) console.log(l.line);
}
await (await import(process.env.STEPS_FILE)).default({ page, trace });
await browser.close();
