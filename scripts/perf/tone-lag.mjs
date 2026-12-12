// Frame times and graphics-thread work on the desk in each plan tone (Faded, Photo, Color):
// Ctrl+wheel zoom, wheel pan, middle-drag pan and drawing a line. Each tone gets a fresh page.
//   npm run site:build, serve dist-site, then:
//   [PLAN=/abs/aerial.pdf|.jpg] [LONG=1] [WORKER=1] [TILES=1] node scripts/perf/tone-lag.mjs http://127.0.0.1:<port>/ [B1|B2] [dpr] [faded,photo,color]
// PLAN replaces the Sheet's plan (a real aerial is far bigger than the sample's). LONG breaks down the
// main thread's long tasks, WORKER the raster and compositor work, TILES the tiles drawn per layer.
import { chromium } from "playwright";
const [base = "http://127.0.0.1:8813/", tab = "B2", dpr = "2", tonesArg = "faded,photo,color"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
let page;
// Each tone gets a fresh page from the same start, so every run begins at the same zoom.
async function open() {
  if (page) await page.context().close();
  page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(dpr) })).newPage();
  page.on("pageerror", (e) => console.log("ERR", e.message));
  await page.goto(`${base}index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), tab);
  await page.waitForTimeout(2500);
  // PLAN=/abs/file.jpg|.pdf replaces the Sheet's plan first: a real aerial is far bigger than the sample's.
  if (process.env.PLAN) {
    await page.locator("input[data-underlay-file]").first().setInputFiles(process.env.PLAN);
    await page.waitForTimeout(1500);
    // Replacing asks whether to keep the Drawing Scale: keep it.
    const keep = page.locator("[data-keep-scale-yes]");
    if (await keep.count()) await keep.click();
    await page.waitForTimeout(6000);
  }
}

async function start() {
  await page.evaluate(() => {
    window.__pf = { frames: [], long: [], last: performance.now(), on: true };
    const loop = (t) => { const p = window.__pf; if (!p.on) return; p.frames.push(t - p.last); p.last = t; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__pf.long.push(Math.round(e.duration)); });
    po.observe({ type: "longtask" });
    window.__pf.po = po;
  });
}
async function stop() {
  return page.evaluate(() => {
    const p = window.__pf; p.on = false; p.po.disconnect();
    const f = p.frames.slice(1).sort((a, b) => a - b);
    const q = (x) => Math.round(f[Math.min(f.length - 1, Math.floor(x * f.length))] * 10) / 10;
    return { frames: f.length, p50: q(0.5), p95: q(0.95), max: q(1), late: f.filter((x) => x > 20).length, long: p.long.length, longMax: p.long.length ? Math.max(...p.long) : 0 };
  });
}
async function setTone(tone) {
  const ok = await page.evaluate((t) => {
    const b = document.querySelector(`[data-underlay-tone="${t}"]`);
    if (!b) return "no button";
    b.click();
    return "ok";
  }, tone);
  await page.waitForTimeout(2500);
  const shown = await page.evaluate(() => {
    const g = document.querySelector("[data-underlay]");
    return g ? `${g.tagName} tone=${g.dataset.tone} baked=${g.dataset.baked ?? "-"} copy=${g.previousElementSibling?.classList.contains("underlay-picture-tone") ? "yes" : "no"} filter=${getComputedStyle(g).filter} opacity=${getComputedStyle(g).opacity} ${g.width ?? ""}x${g.height ?? ""}` : "none";
  });
  return `${ok} | ${shown}`;
}
async function where() {
  return page.evaluate(() => {
    const w = document.querySelector(".viewport-world");
    return `world ${w ? getComputedStyle(w).transform.slice(0, 28) : "-"} details ${document.querySelectorAll("canvas.underlay-detail").length}`;
  });
}
function threadCost(events) {
  const names = new Map(events.filter((e) => e.name === "thread_name").map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const busy = {};
  // Top-level tasks only, so nested slices are not counted twice.
  for (const e of events) {
    if (e.ph !== "X" || !e.dur || !/RunTask|ThreadControllerImpl::RunTask|TaskQueueManager/.test(e.name)) continue;
    const t = (names.get(`${e.pid}:${e.tid}`) ?? "?").replace(/\d+$/, "");
    busy[t] = (busy[t] ?? 0) + e.dur / 1000;
  }
  const frames = events.filter((e) => e.name === "PipelineReporter" && e.ph === "b");
  const states = {};
  for (const f of frames) { const s = f.args?.chrome_frame_reporter?.state ?? "?"; states[s] = (states[s] ?? 0) + 1; }
  // What the main thread's long tasks were made of.
  if (process.env.LONG) {
    const main = [...names].find(([, n]) => n === "CrRendererMain")?.[0];
    const tasks = events.filter((e) => e.ph === "X" && `${e.pid}:${e.tid}` === main && e.dur > 40000 && /RunTask/.test(e.name));
    for (const t of tasks) {
      const inner = {};
      for (const e of events) if (e.ph === "X" && `${e.pid}:${e.tid}` === main && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && e !== t && e.dur > 3000) inner[e.name] = (inner[e.name] ?? 0) + Math.round(e.dur / 1000);
      console.log("  long", Math.round(t.dur / 1000), JSON.stringify(inner));
    }
  }
  if (process.env.TILES) {
    const byLayer = {};
    for (const e of events) {
      if (e.name !== "RasterTask" || e.ph !== "X") continue;
      const tile = e.args?.tileData ?? e.args?.data ?? e.args;
      const k = JSON.stringify(tile).match(/"(layerId|layer_id)":(\d+)/)?.[2] ?? "?";
      byLayer[k] = byLayer[k] ?? { n: 0, ms: 0 };
      byLayer[k].n += 1; byLayer[k].ms += (e.dur ?? 0) / 1000;
    }
    console.log("   tiles by layer", JSON.stringify(Object.fromEntries(Object.entries(byLayer).map(([k, v]) => [k, `${v.n}/${Math.round(v.ms)}ms`]))));
    const one = events.find((e) => e.name === "RasterTask" && e.ph === "X");
    if (one && !globalThis.__shown) { globalThis.__shown = 1; console.log("   sample", JSON.stringify(one.args).slice(0, 400)); }
  }
  if (process.env.WORKER) {
    const inner = {};
    for (const e of events) {
      if (e.ph !== "X" || !e.dur) continue;
      const t = names.get(`${e.pid}:${e.tid}`) ?? "";
      if (!/ThreadPoolForegroundWorker|VizCompositor|CrGpuMain/.test(t) || /RunTask/.test(e.name)) continue;
      const k = `${t.replace(/\d+$/, "")}|${e.name}`;
      inner[k] = (inner[k] ?? 0) + e.dur / 1000;
    }
    console.log("  ", JSON.stringify(Object.fromEntries(Object.entries(inner).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, Math.round(v)]))));
  }
  const out = Object.fromEntries(Object.entries(busy).filter(([, v]) => v > 20).map(([k, v]) => [k, Math.round(v)]));
  return { ...out, frames: states };
}
const cx = 760, cy = 470;
async function zoom() {
  await page.mouse.move(cx, cy);
  await start();
  for (let i = 0; i < 40; i++) { await page.keyboard.down("Control"); await page.mouse.wheel(0, i < 20 ? -40 : 40); await page.keyboard.up("Control"); await page.waitForTimeout(16); }
  await page.waitForTimeout(400);
  return stop();
}
async function wheelPan() {
  await page.mouse.move(cx, cy);
  await start();
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(i % 20 < 10 ? 30 : -30, i < 20 ? 40 : -40); await page.waitForTimeout(16); }
  await page.waitForTimeout(400);
  return stop();
}
async function dragPan() {
  // Middle-button drag pans the desk.
  await page.mouse.move(cx, cy);
  await start();
  await page.mouse.down({ button: "middle" });
  for (let i = 1; i <= 40; i++) { await page.mouse.move(cx + Math.sin(i / 6) * 200, cy + Math.cos(i / 6) * 120); await page.waitForTimeout(16); }
  await page.mouse.up({ button: "middle" });
  await page.waitForTimeout(400);
  return stop();
}
async function draw() {
  // A freehand-length drag with the line tool armed: the draw overlay repaints on every move.
  await page.evaluate(() => document.querySelector('[data-desk-tool="line"]')?.click());
  await page.waitForTimeout(200);
  await page.mouse.move(cx - 200, cy);
  await start();
  await page.mouse.down();
  for (let i = 1; i <= 40; i++) { await page.mouse.move(cx - 200 + i * 10, cy + Math.sin(i / 5) * 120); await page.waitForTimeout(16); }
  await page.mouse.up();
  await page.waitForTimeout(400);
  const r = await stop();
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  return r;
}
for (const tone of tonesArg.split(",")) {
  await open();
  console.log(`\n== ${tab} ${tone}: ${await setTone(tone)} | ${await where()}`);
  for (const [name, run] of [["zoom", zoom], ["wheel pan", wheelPan], ["drag pan", dragPan], ["draw", draw]]) {
    // Two runs, keep the second (the first warms caches). The second is traced:
    // a desk's late frames are on the compositor and raster threads, which rAF never sees.
    await run();
    await page.waitForTimeout(600);
    await browser.startTracing(page, { categories: ["cc", "gpu", "viz", "benchmark", "disabled-by-default-devtools.timeline.frame", "devtools.timeline", "toplevel", ...(process.env.TILES ? ["disabled-by-default-cc.debug"] : [])] });
    const r = await run();
    const events = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
    console.log(name.padEnd(10), JSON.stringify(r), JSON.stringify(threadCost(events)), await where());
    await page.waitForTimeout(600);
  }
}
await browser.close();
