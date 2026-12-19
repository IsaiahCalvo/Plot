// Style recalc per pointer move while drawing a line, with groups of :has() rules taken out of the page:
// finds a :has() that makes Chrome restyle the whole page on every change (drag-cursor.ts).
//   node scripts/perf/restyle-probe.mjs http://127.0.0.1:<port>/ [B1]   (serve dist-site after npm run site:build)
import { chromium } from "playwright";
const [base = "http://127.0.0.1:8815/", tab = "B1"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const groups = {
  none: [],
  all: [":has("],
  htmlHas: ["html:has("],
  bodyHas: ["body:has("],
  shapeHover: [":has(> .shape-layer"],
  handGear: ["[data-viewport-world]:has("],
  appHas: ["#app:has(", ".app:has(", ".app.has-schedule:has("],
  activeNotHas: [":active:not(:has("],
  labelHas: ["label:has("],
};
for (const [name, pats] of Object.entries(groups)) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
  await page.goto(`${base}index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), tab);
  await page.waitForTimeout(2000);
  const removed = await page.evaluate((pats) => {
    let n = 0;
    const walk = (list) => {
      for (let i = list.cssRules.length - 1; i >= 0; i--) {
        const r = list.cssRules[i];
        if (r.cssRules && !r.selectorText) walk(r);
        else if (r.selectorText && pats.some((p) => r.selectorText.includes(p))) { list.deleteRule(i); n++; }
      }
    };
    for (const sheet of document.styleSheets) { try { walk(sheet); } catch {} }
    return n;
  }, pats);
  await page.evaluate(() => document.querySelector('[data-desk-tool="line"]')?.click());
  await page.waitForTimeout(300);
  const cx = 760, cy = 470;
  await page.mouse.move(cx - 200, cy);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) { await page.mouse.move(cx - 200 + i * 10, cy); await page.waitForTimeout(30); }
  await browser.startTracing(page, { categories: ["devtools.timeline"] });
  for (let i = 6; i <= 25; i++) { await page.mouse.move(cx - 200 + i * 10, cy + Math.sin(i / 5) * 120); await page.waitForTimeout(30); }
  const events = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
  await page.mouse.up();
  const recalc = events.filter((e) => e.name === "UpdateLayoutTree" && e.ph === "X");
  const counts = recalc.map((e) => e.args?.elementCount).filter(Boolean);
  console.log(name.padEnd(13), "rules out", String(removed).padStart(3), "recalc ms", Math.round(recalc.reduce((a, e) => a + e.dur, 0) / 1000), "elements/recalc", counts.length ? Math.round(counts.reduce((a, b) => a + b, 0) / counts.length) : 0);
  await page.context().close();
}
await browser.close();
