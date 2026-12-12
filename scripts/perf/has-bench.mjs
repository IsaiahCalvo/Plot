// Which :has() rules cost a Sheet switch its style time. Each Sheet switch is
// timed with every :has() rule switched off, then with one switched back on;
// PICK=<regex> instead times the matching rules on and off, four times over.
//   [PICK=tb-inner] node scripts/perf/has-bench.mjs http://localhost:8812/
import { chromium } from "playwright";
const [base = "http://localhost:8812/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(`${base}index.html?reset${process.env.PICK ? `&pick=${encodeURIComponent(process.env.PICK)}` : ""}`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(1500);
const out = await page.evaluate(async () => {
  const ids = ["A1", "C1", "G2", "A3", "B2", "O3"];
  const bench = async () => {
    let total = 0;
    for (let round = 0; round < 3; round++) for (const id of ids) {
      const t = performance.now();
      document.querySelector(`[data-sheet-tab="${id}"]`).click();
      document.body.offsetHeight;
      total += performance.now() - t;
      await new Promise((r) => setTimeout(r, 30));
    }
    return total / (3 * ids.length);
  };
  const rules = [];
  const walk = (list) => { for (const r of list) { if (r instanceof CSSStyleRule) { if (r.selectorText.includes(":has(")) rules.push({ rule: r }); } else if (r.cssRules) walk(r.cssRules); } };
  for (const s of document.styleSheets) try { walk(s.cssRules); } catch {}
  const texts = rules.map(({ rule }) => rule.selectorText);
  const off = (i) => { rules[i].rule.selectorText = "x-off-" + i; };
  const on = (i) => { rules[i].rule.selectorText = texts[i]; };
  const rows = [];
  const all = rules.map((_, i) => i);
  await bench();
  { all.forEach(off); const none = await bench(); all.forEach(on); const full = await bench(); rows.push([full - none, `ALL (${full.toFixed(1)} vs ${none.toFixed(1)})`]); }
  const pick = new URLSearchParams(location.search).get("pick");
  if (pick) {
    const re = new RegExp(pick);
    const chosen = all.filter((i) => re.test(texts[i]));
    for (let r = 0; r < 4; r++) { const full = await bench(); chosen.forEach(off); const less = await bench(); chosen.forEach(on); rows.push([full - less, `${chosen.length} picked off: ${full.toFixed(1)} -> ${less.toFixed(1)}`]); }
  } else for (const k of all) {
    all.forEach(off);
    const none = await bench();
    on(k);
    const one = await bench();
    all.forEach(on);
    rows.push([one - none, texts[k].slice(0, 110)]);
  }
  return rows.sort((a, b) => b[0] - a[0]);
});
console.log("ms more per Sheet switch with the rule on:");
for (const [d, s] of out) console.log(d.toFixed(1).padStart(6), s);
await browser.close();
