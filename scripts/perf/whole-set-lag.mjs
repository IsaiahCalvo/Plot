// The whole set grid on a big job: how long until every Sheet shows, what a zoom, a pan and the left rail
// cost, and whether the rails hold still meanwhile. rAF looks fine on a machine with no graphics card, so
// the trace's thread time and the pictures count too.
//   PLOT_JOBS_ROOT=/tmp/jobs node node_modules/vite/bin/vite.js --port 5181, then:
//   [SHOTS=/tmp/out] [DPR=1] [PARTS=open,zoom,pan,rail] [WAIT=40] node scripts/perf/whole-set-lag.mjs "<Job>" [http://127.0.0.1:5181]
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [job, base = "http://127.0.0.1:5181"] = process.argv.slice(2);
const shots = process.env.SHOTS ?? "";
if (shots) mkdirSync(shots, { recursive: true });
const parts = new Set((process.env.PARTS ?? "open,zoom,pan,rail").split(","));
const waitMs = Number(process.env.WAIT ?? 40) * 1000;
const dpr = Number(process.env.DPR ?? 2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", ignoreDefaultArgs: ["--hide-scrollbars"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
const rel = `${job}/${job}.plt`;
await page.addInitScript(() => {
  const pf = (window.__pf = { frames: [], long: [], on: false, last: 0 });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) pf.long.push(Math.round(e.duration)); }).observe({ type: "longtask", buffered: true });
  // The rails: their boxes on every frame, and how often the app built them again.
  const railBox = () => [".icon-rail", ".region-right-rail, .context-rail, [data-context-rail]"].map((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}` : "none"; }).join(" ");
  const rails = (window.__rails = { boxes: new Set(), rebuilt: 0 });
  new MutationObserver((list) => { for (const m of list) if (m.target instanceof Element && m.target.closest(".icon-rail, .context-rail")) rails.rebuilt++; }).observe(document, { childList: true, subtree: true });
  window.__start = () => { rails.boxes.clear(); rails.rebuilt = 0; pf.frames = []; pf.long = []; pf.on = true; pf.last = performance.now(); const loop = (t) => { if (!pf.on) return; pf.frames.push(t - pf.last); rails.boxes.add(railBox()); pf.last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop); };
  window.__stop = () => { pf.on = false; const f = pf.frames.slice(1).sort((a, b) => a - b); const q = (x) => Math.round(f[Math.min(f.length - 1, Math.floor(x * f.length))] ?? 0); return { n: f.length, p50: q(0.5), p95: q(0.95), max: q(1), late: f.filter((x) => x > 20).length, longs: pf.long.length, longSum: pf.long.reduce((a, b) => a + b, 0), longMax: Math.max(0, ...pf.long), rails: [...rails.boxes], railsRebuilt: rails.rebuilt }; };
  // Every Sheet counts as shown once its paper is drawn, and its plan with it.
  window.__shown = () => { const board = document.querySelector(".ws-board"); if (board) { const [ready, pages] = (board.dataset.ready ?? "0/0").split("/").map(Number); return { pages, paper: ready, plans: pages, plan: ready }; } const all = [...document.querySelectorAll(".ws-page")]; let paper = 0, plan = 0, plans = 0; for (const p of all) { const r = p.querySelector(".ws-paper")?.shadowRoot; if (p.dataset.shown || r?.querySelector(".paper-slot")) paper++; const h = r?.querySelector("[data-underlay-host]"); const u = h?.querySelector("[data-underlay]"); if (u) { plans++; if (u.dataset.painted === "1" || (u.tagName === "IMG" && u.complete)) plan++; } } return { pages: all.length, paper, plans, plan }; };
});
await page.goto(`${base}/?plot=${encodeURIComponent(rel)}`, { waitUntil: "load" });
await page.waitForSelector("[data-viewport]", { timeout: 60000 });
await page.waitForTimeout(1500);
const trace = async (name, fn) => {
  await browser.startTracing(page, { categories: ["cc", "gpu", "viz", "benchmark", "disabled-by-default-devtools.timeline", "devtools.timeline", "toplevel", "blink.user_timing", ...(process.env.PROFILE ? ["disabled-by-default-v8.cpu_profiler"] : [])] });
  await page.evaluate(() => window.__start());
  const t0 = Date.now();
  const extra = await fn();
  const f = await page.evaluate(() => window.__stop());
  const buf = await browser.stopTracing();
  if (process.env.TRACE) writeFileSync(`${process.env.TRACE}-${name.replace(/\W+/g, "-")}.json`, buf);
  const ev = JSON.parse(buf.toString()).traceEvents;
  const names = new Map(ev.filter((e) => e.name === "thread_name").map((e) => [`${e.pid}:${e.tid}`, e.args.name.replace(/[\d/]+$/, "")]));
  const busy = {};
  for (const e of ev) if (e.ph === "X" && e.dur && /RunTask/.test(e.name)) { const t = names.get(`${e.pid}:${e.tid}`) ?? "?"; busy[t] = (busy[t] ?? 0) + e.dur / 1000; }
  const inner = {};
  for (const e of ev) if (e.ph === "X" && e.dur && ["Paint", "Layout", "UpdateLayoutTree", "PrePaint", "Layerize", "Commit", "FunctionCall", "RasterTask", "ImageDecodeTask", "Decode Image"].includes(e.name)) inner[e.name] = (inner[e.name] ?? 0) + e.dur / 1000;
  const st = {};
  for (const e of ev) if (e.name === "PipelineReporter" && e.ph === "b") { const s = e.args?.chrome_frame_reporter?.state?.replace("STATE_", "") ?? "?"; st[s] = (st[s] ?? 0) + 1; }
  const r = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v > 15).map(([k, v]) => [k, Math.round(v)]));
  console.log(`${name.padEnd(12)} ${Date.now() - t0} ms`, extra ?? "", "\n   rAF", JSON.stringify(f), "\n   threads", JSON.stringify(r(busy)), "\n   work", JSON.stringify(r(inner)), "\n   frames", JSON.stringify(st));
};
const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };

// 1. Turn the grid on, wait for every Sheet.
await trace("open grid", async () => {
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(200);
  await page.keyboard.type("Whole set: grid");
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  const t0 = Date.now();
  let s, allPaper = 0;
  for (let i = 0; Date.now() - t0 < waitMs; i++) {
    s = await page.evaluate(() => window.__shown());
    if (i === 4) await shot("1-open-early");
    if (!allPaper && s.pages && s.paper === s.pages) allPaper = Date.now() - t0;
    if (s.pages && s.paper === s.pages && s.plans === s.plan) break;
    await page.waitForTimeout(50);
  }
  return `every Sheet ${allPaper} ms, every plan ${Date.now() - t0} ms ${JSON.stringify(s)}`;
});
await page.waitForTimeout(800);
await shot("2-grid");
await page.mouse.move(700, 420);
const wheel = async (n, dy) => { for (let i = 0; i < n; i++) { await page.keyboard.down("Control"); await page.mouse.wheel(0, dy); await page.keyboard.up("Control"); await page.waitForTimeout(16); } };
if (parts.has("zoom")) {
  await trace("zoom in", async () => { await wheel(30, -40); });
  await page.waitForTimeout(300); await shot("3-zoomed-in-300ms");
  await page.waitForTimeout(1500); await shot("4-zoomed-in-rest");
}
if (parts.has("pan")) { await trace("pan", async () => { for (let i = 0; i < 40; i++) { await page.mouse.wheel(60, 30); await page.waitForTimeout(16); } }); await page.waitForTimeout(500); await shot("5-panned"); }
if (parts.has("zoom")) {
  await trace("zoom out", async () => { await wheel(30, 40); });
  await page.waitForTimeout(300); await shot("6-zoomed-out-300ms");
}
if (parts.has("rail")) {
  await page.waitForTimeout(1000);
  await trace("left rail x4", async () => { for (let i = 0; i < 4; i++) { await page.locator("[data-left-panel='layers']").first().click(); await page.waitForTimeout(450); if (i === 0) await shot("7-rail"); } });
}
await browser.close();
