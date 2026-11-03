// The desk on a real big job (gap S35: Watchung Hills, ~500 Devices; Hillsdale GGW, three PDF plans):
// open, Sheet switches, a click on a Device, a drag, undo. Event Timing (input to frame on screen) and
// whether the paint was full. Needs a dev server on PLOT_BASE whose jobs root holds the job; resets it
// from PLOT_PRISTINE when given.
//   node scripts/perf/big-job-walk.mjs "wh/Watchung Hills Regional High School.plt" [runs]
import { execSync } from "node:child_process";
import * as P from "./perf-lib.mjs";

const rel = process.argv[2];
const RUNS = Number(process.argv[3] ?? 2);
if (!rel) throw new Error("Usage: node scripts/perf/big-job-walk.mjs <job/file.plt> [runs]");

function reset() {
  const src = process.env.PLOT_PRISTINE;
  const dst = process.env.PLOT_JOBS_ROOT;
  if (src && dst) execSync(`rm -rf "${dst}" && cp -r "${src}" "${dst}"`);
}

async function watch(page) {
  await page.evaluate(() => {
    window.__ev = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__ev.push({ name: e.name, dur: e.duration }); }).observe({ type: "event", durationThreshold: 16, buffered: false });
  });
}

async function step(page, label, run, settle = 700) {
  await page.evaluate(() => { window.__ev = []; window.__p0 = { ...(globalThis.__plotPaints ?? {}) }; });
  const t0 = Date.now();
  await run();
  const wall = Date.now() - t0;
  await page.waitForTimeout(settle);
  return page.evaluate(({ label, wall }) => {
    const worst = window.__ev.filter((e) => /click|pointer|key|mouse/.test(e.name)).sort((a, b) => b.dur - a.dur)[0];
    const p = globalThis.__plotPaints ?? {};
    return { label, ms: worst ? Math.round(worst.dur) : 0, wall, full: (p.full ?? 0) - (window.__p0.full ?? 0), why: (globalThis.__plotPaintWhy ?? []).at(-1) ?? null };
  }, { label, wall });
}

const all = [];
for (let run = 0; run < RUNS; run += 1) {
  reset();
  const { browser, page, errors } = await P.launch();
  const open = await P.openPlot(page, rel, 3000);
  await watch(page);
  const rows = [{ label: "open (to the viewport)", ms: open }];
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.getAttribute("data-sheet-tab")));
  const plans = tabs.filter((id) => /^B\d+$/.test(id)).slice(0, 3);
  const others = tabs.filter((id) => /^[GKN]\d+$/.test(id)).slice(0, 2);
  for (const id of [...plans, ...others, plans[0]]) {
    if (!id) continue;
    rows.push(await step(page, `switch to ${id}`, () => page.click(`[data-sheet-tab="${id}"]`)));
  }
  const dev = await page.evaluate(() => {
    const e = [...document.querySelectorAll("[data-device-id]")].find((n) => { const r = n.getBoundingClientRect(); return r.width > 4 && r.top > 120 && r.left > 300 && r.bottom < innerHeight - 80; });
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  if (dev) {
    rows.push(await step(page, "click a Device", () => page.mouse.click(dev.x, dev.y)));
    rows.push(await step(page, "drag it", () => P.drag(page, dev, { x: dev.x + 60, y: dev.y + 30 }, 20), 1200));
    rows.push(await step(page, "undo", () => page.keyboard.press("Control+z"), 1200));
    rows.push(await step(page, "click empty paper", () => page.mouse.click(dev.x + 140, dev.y + 90)));
  }
  rows.push({ label: "errors", ms: errors.length, why: errors.slice(0, 3).join(" | ") || null });
  all.push(rows);
  await browser.close();
}
for (let i = 0; i < all[0].length; i += 1) {
  const r = all[0][i];
  const ms = all.map((rows) => rows[i]?.ms ?? 0);
  const full = all.some((rows) => rows[i]?.full);
  console.log(`${String(Math.max(...ms)).padStart(6)} ms  [${ms.join(", ")}]  ${full ? "FULL " : ""}${r.label}${full && r.why ? `  why: ${String(r.why).slice(0, 140)}` : ""}${r.label === "errors" && r.why ? `  ${r.why}` : ""}`);
}
