// How long one click takes to paint, and whether it rebuilt the app (__plotPaints full) or patched.
//   node scripts/perf/click-cost.mjs http://localhost:8811/ [list]
import { chromium } from "playwright";
const [base = "http://localhost:8811/", mode = ""] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(1500);
if (mode === "list") {
  console.log(await page.evaluate(() => [...document.querySelectorAll("button, [role=button]")].filter((b) => b.getClientRects().length).map((b) => `${b.outerHTML.slice(0, 160).replace(/\s+/g, " ")}`).join("\n")));
  await browser.close();
  process.exit(0);
}
// Event Timing gives each click's whole cost: handler, paint and the frame shown (as INP counts it).
await page.evaluate(() => {
  window.__ev = [];
  new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__ev.push({ name: e.name, dur: e.duration, proc: e.processingEnd - e.processingStart }); }).observe({ type: "event", durationThreshold: 16, buffered: false });
});
const rows = [];
async function step(label, run, settle = 600) {
  await page.evaluate(() => { window.__p0 = { ...globalThis.__plotPaints }; window.__ev = []; });
  try { await run(); } catch (e) { console.log(`skip ${label}: ${e.message.split("\n")[0]}`); return; }
  await page.waitForTimeout(settle);
  const r = await page.evaluate(() => {
    const worst = window.__ev.filter((e) => /click|pointer|key|mouse/.test(e.name)).sort((a, b) => b.dur - a.dur)[0];
    return { full: globalThis.__plotPaints.full - window.__p0.full, patch: globalThis.__plotPaints.patch - window.__p0.patch, ms: worst ? Math.round(worst.dur) : 0, js: worst ? Math.round(worst.proc) : 0, why: (globalThis.__plotPaintWhy ?? []).at(-1) };
  });
  rows.push({ label, ...r });
  console.log(`${r.full ? "FULL" : r.ms > 100 ? "SLOW" : "ok  "} ${String(r.ms).padStart(4)} ms (js ${String(r.js).padStart(4)})  full ${r.full} patch ${r.patch}  ${label}${r.full ? `   why: ${String(r.why).slice(0, 160)}` : ""}`);
}
globalThis.step = step;
globalThis.page = page;
const script = process.env.STEPS_FILE;
if (script) await (await import(script)).default({ page, step });
await browser.close();
