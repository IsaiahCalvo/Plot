// The riser glides what a change moved instead of jumping (riser-glide.ts, thread "Auto-build riser diagrams",
// Nov 14). Build and serve the test site first:
//   npm run site:build && (cd dist-site && python3 -m http.server 8822)
//   node scripts/riser-glide-walk.mjs [base url] [job.plt to load over the Sample School] [riser tab]
// Sends a group to another closet, undoes it, drags a label; prints one line per check, exits 1 on a failure.
import fs from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:8822";
const file = process.argv[3];
const tab = process.argv[4] ?? "C1";
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--disable-partial-raster"] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
let page = await ctx.newPage();
const errors = [];
let failed = 0;
const check = (label, ok, got = "") => { if (!ok) failed++; console.log(`${ok ? "ok " : "NOT"} ${label}${ok ? "" : `  got ${JSON.stringify(got)}`}`); };

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector("[data-sheet-tab]", { timeout: 60000 });
if (file) {
  // Any .plt rides in over the Sample School, then a fresh tab opens it.
  const doc = JSON.parse(fs.readFileSync(file, "utf8"));
  const plots = await page.evaluate(async () => (await (await fetch("/api/plots")).json()).plots);
  const cur = plots.find((p) => /Sample School/i.test(p.name)) ?? plots[0];
  await page.evaluate(async ([d, c]) => (await fetch("/api/plots/save", { method: "POST", body: JSON.stringify({ document: d, jobFolder: c.jobFolder, fileName: c.name }) })).status, [doc, cur]);
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await page.waitForTimeout(3000);
  await page.close({ runBeforeUnload: true });
  page = await ctx.newPage();
  await page.goto(`${base}/index.html`);
  await page.waitForSelector("[data-sheet-tab]", { timeout: 60000 });
}
page.on("pageerror", (e) => errors.push(e.message));
await page.click(`[data-sheet-tab="${tab}"]`);
await page.waitForSelector("svg.riser-sheet [data-riser-group]", { timeout: 60000 });
await page.waitForTimeout(1200);

/** Every closet's screen spot, each frame for about a second and a half, from now on. */
const watch = () => page.evaluate(() => {
  window.__frames = [];
  const tick = () => {
    const spots = {};
    for (const el of document.querySelectorAll("[data-desk] svg.riser-sheet rect.rs-hit[data-open-closet]")) {
      const id = el.getAttribute("data-open-closet");
      if (!(id in spots)) { const b = el.getBoundingClientRect(); spots[id] = [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10]; }
    }
    window.__frames.push(spots);
    if (window.__frames.length < 90) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
/** Closets that ended somewhere else, and whether each passed a spot between its start and its end. */
const moves = async () => {
  const frames = await page.evaluate(() => window.__frames);
  const first = frames[0];
  const last = frames[frames.length - 1];
  return Object.keys(last).filter((id) => first[id] && (first[id][0] !== last[id][0] || first[id][1] !== last[id][1])).map((id) => {
    const between = frames.some((f) => f[id] && (f[id][0] !== first[id][0] || f[id][1] !== first[id][1]) && (f[id][0] !== last[id][0] || f[id][1] !== last[id][1]));
    return { id, from: first[id], to: last[id], between };
  });
};

// 1. A group dropped on another closet: the closets the new layout moves glide there.
const labels = await page.$$eval("[data-desk] svg.riser-sheet .rs-label-box[data-riser-group]", (e) => e.map((x) => { const b = x.getBoundingClientRect(); return { key: x.getAttribute("data-riser-group"), x: b.x + b.width / 2, y: b.y + b.height / 2 }; }));
const home = labels[0];
const target = await page.$$eval("[data-desk] svg.riser-sheet rect.rs-hit[data-open-closet]", (e, key) => {
  const other = e.find((x) => !key.includes(`|${x.getAttribute("data-open-closet")}|`));
  const b = other.getBoundingClientRect();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}, home.key);
await page.mouse.move(home.x, home.y);
await page.mouse.down();
for (let i = 1; i <= 20; i++) { await page.mouse.move(home.x + (target.x - home.x) * i / 20, home.y + (target.y - home.y) * i / 20); await page.waitForTimeout(25); }
await page.waitForTimeout(150);
await watch();
await page.mouse.up();
await page.waitForTimeout(2000);
const said = await page.evaluate(() => [...document.querySelectorAll(".toast-stack, [role=status]")].map((e) => e.innerText).join(" "));
check("the drop sends the group", /Sent \d+ Devices? to/.test(said), said);
const sent = await moves();
if (sent.length === 0) console.log("-- the send moved no other closet on this page");
check("every closet the send moved glides there, none jumps", sent.every((m) => m.between), sent);

// 2. Undo: the closets glide back.
await page.mouse.move(5, 500);
await watch();
await page.keyboard.press("Control+z");
await page.waitForTimeout(2000);
const back = await moves();
check("undo puts the closets back", back.length === sent.length, { sent, back });
check("they glide back, none jumps", back.every((m) => m.between), back);

// 3. A label dragged by hand moves nothing else, so nothing glides and nothing keeps a transform.
const again = await page.$$eval("[data-desk] svg.riser-sheet .rs-label-box[data-riser-group]", (e) => { const b = e[0].getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
await page.mouse.move(again.x, again.y);
await page.mouse.down();
for (let i = 1; i <= 8; i++) { await page.mouse.move(again.x + 3 * i, again.y + 2 * i); await page.waitForTimeout(25); }
await watch();
await page.mouse.up();
await page.waitForTimeout(2000);
check("a label drag moves no closet", (await moves()).length === 0, await moves());
const held = await page.$$eval("[data-desk] svg.riser-sheet [style*='translate']", (e) => e.length);
check("nothing is left part way", held === 0, held);
check("no page errors", errors.length === 0, errors);
await browser.close();
process.exit(failed ? 1 : 0);
