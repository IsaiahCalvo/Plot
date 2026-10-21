// Readiness item 4: a Sheet switch, a tool armed and the first Schedule open,
// over a few fresh loads, two ways:
//  - "frame": from the input to the end of the main thread's work on the frame
//    that shows it (handler, style, layout, paint), timed in the page with a
//    requestAnimationFrame and a message after it. This is what Plot controls.
//  - "shown": the browser's own Event Timing, to the frame on screen. Headless
//    Chromium here composites in software (SoftwareRenderer::DoDrawQuad, 10 to
//    30 ms a frame for a page of plan), which a GPU does in a few ms, so this
//    one reads high on this machine.
// Build and serve the site first:
//   npm run site:build && python3 -m http.server 8811 --directory dist-site
//   node scripts/perf/item4-measure.mjs http://localhost:8811/ [loads]
import { chromium } from "playwright";
const [base = "http://localhost:8811/", loadsArg = "3"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const out = {};
const add = (k, v) => (out[k] ??= []).push(v);
const errors = [];
for (let load = 0; load < Number(loadsArg); load += 1) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    window.__ev = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ev.push({ name: e.name, dur: e.duration, delay: e.processingStart - e.startTime, js: e.processingEnd - e.processingStart }); }).observe({ type: "event", durationThreshold: 16 });
    window.__frame = {};
    const channel = new MessageChannel();
    let pending = null;
    channel.port1.onmessage = () => { if (pending) { window.__frame[pending.type] = performance.now() - pending.at; pending = null; } };
    for (const type of ["click", "keydown"]) window.addEventListener(type, (e) => {
      pending = { type, at: e.timeStamp };
      requestAnimationFrame(() => channel.port2.postMessage(0));
    }, true);
  });
  const take = async (name, settle = 500) => {
    await page.waitForTimeout(settle);
    return page.evaluate((kind) => { const hit = window.__ev.filter((e) => e.name === kind); window.__ev = []; const worst = hit.reduce((m, e) => (e.dur > m.dur ? e : m), { dur: 0, delay: 0, js: 0 }); const frame = window.__frame[kind] ?? 0; window.__frame = {}; return { ...worst, frame }; }, name);
  };
  for (const [i, id] of ["C1", "H2", "G1", "B1", "C1", "H2", "G1", "B1"].entries()) {
    await page.click(`[data-sheet-tab="${id}"]`);
    add(i < 4 ? "sheet first visit" : "sheet switch back", await take("click"));
  }
  for (const tool of ["line", "rectangle", "wall", "move", "dimension"]) {
    await page.click(`[data-desk-tool="${tool}"]`);
    add("tool armed (dock)", await take("click"));
    await page.keyboard.press("Escape");
    add("tool put down (Esc)", await take("keydown"));
  }
  for (const key of ["l", "r"]) {
    await page.keyboard.press(key);
    add("tool armed (key)", await take("keydown"));
    await page.keyboard.press("Escape");
    await take("keydown");
  }
  await page.click('[data-left-panel="schedules"]');
  add("Schedules pane", await take("click", 900));
  for (const [i, kind] of ["camera", "door", "patching", "camera"].entries()) {
    await page.click(`.sc-card[data-open-schedule="${kind}"]`);
    add(i === 0 ? "first schedule open" : "schedule switch", await take("click", 900));
  }
  await page.context().close();
}
await browser.close();
const med = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
for (const [k, list] of Object.entries(out)) {
  const d = list.map((e) => Math.round(e.dur));
  const f = list.map((e) => Math.round(e.frame));
  console.log(`${k.padEnd(22)} frame median ${String(med(f)).padStart(4)} max ${String(Math.max(...f)).padStart(4)}  |  shown median ${String(med(d)).padStart(4)} max ${String(Math.max(...d)).padStart(4)}  |  handler median ${String(Math.round(med(list.map((e) => e.js)))).padStart(3)}  n=${d.length}`);
}
if (errors.length) console.log("errors:", errors);
