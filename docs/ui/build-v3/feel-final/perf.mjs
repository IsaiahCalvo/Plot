// Release and click cost on the audit's scene (Woodland Park, 1440x900).
// Event Timing processing time per gesture, plus rAF frame gaps around the release.
import { openJob, wait } from "./lib.mjs";
const { browser, page } = await openJob();
const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-id]")].map((e) => e.dataset.shapeId));
const b = await ids();
await page.keyboard.press("r"); await page.keyboard.press("Enter");
await page.mouse.click(820, 520); await page.mouse.click(960, 640); await wait(page, 800);
const created = (await ids()).filter((x) => !b.includes(x))[0];
if (!created) { console.log("no rect"); }
const arm = () => page.evaluate(() => {
  window.__ev = []; window.__po?.disconnect();
  window.__po = new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__ev.push({ n: e.name, p: Math.round(e.processingEnd - e.processingStart), d: Math.round(e.duration) })));
  window.__po.observe({ type: "event", durationThreshold: 16, buffered: false });
  window.__fr = { t: [], long: [] }; let last = performance.now();
  const loop = (n) => { if (!window.__fr) return; window.__fr.t.push(n - last); last = n; window.__fr.raf = requestAnimationFrame(loop); };
  window.__fr.raf = requestAnimationFrame(loop);
  try { window.__lo?.disconnect(); window.__lo = new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__fr?.long.push(Math.round(e.duration)))); window.__lo.observe({ type: "longtask" }); } catch {}
});
const read = (names) => page.evaluate((names) => {
  const f = window.__fr; cancelAnimationFrame(f.raf); window.__fr = null;
  const worst = Math.round(Math.max(0, ...f.t.slice(1)));
  const ev = {}; for (const e of window.__ev) if (!names || names.includes(e.n)) ev[e.n] = Math.max(ev[e.n] ?? 0, e.p);
  return { ev, worstFrame: worst, long: f.long };
}, names);
const results = {};
const drag = async (label, x, y, dx, dy, n = 20) => {
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= n; i++) { await page.mouse.move(x + dx * i, y + dy * i); await page.evaluate(() => new Promise((r) => requestAnimationFrame(r))); }
  await arm(); await page.mouse.up(); await wait(page, 700);
  results[label] = await read(["pointerup", "click", "mouseup"]);
};
const click = async (label, x, y, names = ["pointerdown", "pointerup", "click", "mousedown"]) => {
  await arm(); await page.mouse.click(x, y); await wait(page, 500); results[label] = await read(names);
};
await drag("move rect release", 821, 580, 3, 2);
const corner = await page.evaluate(() => { const hs = [...document.querySelectorAll("[data-handle]")].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), e.getAttribute("data-handle")]; }); return hs.find((h) => h[2] === "br") ?? hs[0]; });
if (corner) await drag("resize release", corner[0], corner[1], 2, 2);
await click("click device (select)", 665, 302);
await drag("device drag release", 665, 302, 3, 2);
await click("click empty (deselect)", 1000, 800);
await drag("window select release", 700, 150, 6, 5);
await arm(); await page.keyboard.press("Control+z"); await wait(page, 500); results["Ctrl+Z"] = await read(["keydown", "keyup"]);
await arm(); await page.keyboard.press("Control+Shift+z"); await wait(page, 500); results["Ctrl+Shift+Z"] = await read(["keydown", "keyup"]);
for (const [k, v] of Object.entries(results)) console.log(`${k.padEnd(24)} ${JSON.stringify(v)}`);
await browser.close();
