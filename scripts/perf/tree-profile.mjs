// CPU profile as a tree under a named function, summed over steps.
import { chromium } from "playwright";
const [base = "http://localhost:8812/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(1500);
const cdp = await page.context().newCDPSession(page);
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 100 });
const ROOT = process.env.ROOT ?? "sheetPaint";
const DEPTH = Number(process.env.DEPTH ?? 4);
const MIN = Number(process.env.MIN ?? 3);
async function profile(label, run, settle = 500) {
  await cdp.send("Profiler.start");
  await run();
  await page.waitForTimeout(settle);
  const { profile: p } = await cdp.send("Profiler.stop");
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const hits = new Map();
  p.samples.forEach((id, i) => hits.set(id, (hits.get(id) ?? 0) + (p.timeDeltas[i + 1] ?? 0) / 1000));
  const tot = new Map();
  const sum = (n) => { let t = hits.get(n.id) ?? 0; for (const c of n.children ?? []) t += sum(byId.get(c)); tot.set(n.id, t); return t; };
  sum(p.nodes[0]);
  const name = (n) => `${n.callFrame.functionName || "(anon)"}:${n.callFrame.lineNumber + 1}`;
  // merge children with same name
  const print = (ids, d) => {
    const groups = new Map();
    for (const id of ids) { const n = byId.get(id); const k = name(n); const g = groups.get(k) ?? { t: 0, kids: [] }; g.t += tot.get(id); g.kids.push(...(n.children ?? [])); groups.set(k, g); }
    for (const [k, g] of [...groups].sort((a, b) => b[1].t - a[1].t)) { if (g.t < MIN) continue; console.log(`${"  ".repeat(d)}${g.t.toFixed(1)} ${k}`); if (d < DEPTH) print(g.kids, d + 1); }
  };
  if (process.env.CALLERS) {
    // Bottom-up: who calls the named function, by time spent in it.
    const parent = new Map();
    for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const byPath = new Map();
    for (const n of p.nodes) {
      if (n.callFrame.functionName !== process.env.CALLERS) continue;
      const t = tot.get(n.id);
      const path = [];
      for (let cur = parent.get(n.id); cur && path.length < DEPTH; cur = parent.get(cur)) path.push(name(byId.get(cur)));
      const k = path.join(" < ");
      byPath.set(k, (byPath.get(k) ?? 0) + t);
    }
    console.log(`\n== ${label}: callers of ${process.env.CALLERS}`);
    for (const [k, t] of [...byPath].sort((a, b) => b[1] - a[1])) if (t >= MIN) console.log(t.toFixed(1).padStart(6), k);
    return;
  }
  const roots = p.nodes.filter((n) => n.callFrame.functionName === ROOT).map((n) => n.id);
  console.log(`\n== ${label}`);
  print(roots, 0);
}
await (await import(process.env.STEPS_FILE)).default({ page, profile });
await browser.close();
