// Isaiah's Oct 20 complaints, walked again on the built site (plot-ux/interaction-rules.md, gaps 1 to 5):
// nothing on the plan is picked from outside the viewport (AutoCAD paper space), viewport zoom sticks
// (AutoCAD keeps a viewport's view), a picked device's tag never moves, every tag of a kind is one size,
// and zooming keeps the chrome a fixed screen size while the annotations scale (Survey's feel).
// Films the zoom and the pick into <out>/<scene>/NNN.png.
//   npm run site:build && (cd dist-site && python3 -m http.server 8811) &
//   node scripts/oct20-complaints-walk.mjs http://localhost:8811/ <out dir>
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const [base = "http://localhost:8811/", out = "."] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
const failed = [];
// A trade-off settled with Isaiah: reported, not failed.
const note = (name, ok, detail = "") => console.log(`${ok ? "ok  " : "ASK "} ${name}${detail ? `: ${detail}` : ""}`);
const check = (name, ok, detail = "") => {
  if (!ok) failed.push(name);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};

async function film(name, step, settle = 900) {
  const dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await wait(300);
  const result = await step();
  await wait(settle);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  frames.forEach((data, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(data, "base64")));
  return result;
}

const focus = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus);
const world = () => page.evaluate(() => document.querySelector("[data-viewport-world]")?.style.transform ?? "");
const edgePicked = () => page.evaluate(() => Boolean(document.querySelector("[data-viewport-edge].is-picked, svg.viewport-edge.is-picked")));
const devicesPicked = () => page.evaluate(() => document.querySelectorAll("[data-device-id].is-selected, [data-device-id].is-picked").length);
const centerOf = async (loc) => {
  const b = await loc.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const clear = async () => {
  await page.keyboard.press("Escape");
  await page.mouse.click(30, 450);
  await wait(250);
};
const open = async () => {
  await page.goto(`${base}index.html`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(1500);
  await page.click('[data-sheet-tab="B1"]');
  await wait(1200);
};

await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(1200);
await page.click('[data-sheet-tab="B1"]');
await wait(1200);
const vp = await page.locator("[data-viewport]").first().boundingBox();

// 0. A rectangle drawn on the plan, to try picking it from paper space too.
await page.mouse.dblclick(vp.x + vp.width * 0.2, vp.y + vp.height * 0.85);
await wait(600);
await page.keyboard.press("r");
await wait(200);
await page.mouse.move(vp.x + vp.width * 0.12, vp.y + vp.height * 0.8);
await page.mouse.down();
await page.mouse.move(vp.x + vp.width * 0.3, vp.y + vp.height * 0.92, { steps: 6 });
await page.mouse.up();
await wait(400);
await page.keyboard.press("Escape");
await page.keyboard.press("Escape");
await wait(300);
const done = page.locator("[data-edit-done]").first();
if ((await focus()) !== "sheet" && (await done.count())) await done.click();
await wait(600);
check("back on the sheet after drawing", (await focus()) === "sheet", await focus());

// 1. From paper space, a press on anything in the plan picks the viewport only.
const targets = {
  "a device": page.locator("[data-viewport] [data-device-id] .figure-svg").nth(5),
  "a tag": page.locator("[data-viewport] svg.tag-bubble").nth(8),
  "a pathway label": page.locator("[data-viewport] text.pathway-label").first(),
  "a leader": page.locator("[data-viewport] .device-leader").first(),
};
for (const [name, loc] of Object.entries(targets)) {
  await clear();
  const [x, y] = await centerOf(loc);
  await page.mouse.click(x, y);
  await wait(400);
  check(`from the sheet, ${name} picks the viewport and nothing in it`, (await edgePicked()) && (await devicesPicked()) === 0);
}
await clear();
await page.mouse.click(vp.x + vp.width * 0.12, vp.y + vp.height * 0.86);
await wait(400);
check("from the sheet, the drawn rectangle's edge picks the viewport", (await edgePicked()) && !(await page.evaluate(() => document.querySelector("[data-shape-id].is-picked, [data-shape-id].is-selected"))));
await clear();

// 2. Zoom inside the viewport sticks after leaving, and after a reload; the printed scale stays.
// The printed scale, as the status bar and title block show it on the sheet.
const scaleNow = () => page.evaluate(() => [...new Set(document.body.innerText.match(/\d+(?:\/\d+)?" = 1'-0"/g) ?? [])].join(" "));
const scale0 = await scaleNow();
await page.mouse.dblclick(vp.x + vp.width * 0.55, vp.y + vp.height * 0.45);
await wait(600);
check("a double-click works in the plan", (await focus()) === "viewport", await focus());
const before = await world();
await film("zoom-in-viewport", async () => {
  await page.mouse.move(vp.x + vp.width * 0.55, vp.y + vp.height * 0.45);
  await page.keyboard.down("Control");
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, -120);
    await wait(60);
  }
  await page.keyboard.up("Control");
});
const zoomed = await world();
check("Ctrl+wheel zooms the plan", zoomed !== before, `${before} -> ${zoomed}`);
await page.keyboard.press("Escape");
await wait(300);
if ((await focus()) !== "sheet" && (await done.count())) await done.click();
await wait(700);
check("leaving the viewport keeps its zoom", (await world()) === zoomed, await world());
// The view goes into the job a moment after it settles; the test site writes when the browser is idle.
await wait(3500);
await open();
check("a reload keeps it too (the view is saved in the job)", (await world()) === zoomed, await world());
const scale1 = await scaleNow();
check("the printed scale stays the same", scale0 !== "" && scale0 === scale1, `${scale0} / ${scale1}`);
// The rest starts again from a fresh job at its first view.
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await wait(1200);
await page.click('[data-sheet-tab="B1"]');
await wait(1200);
check("a fresh job's view starts at the whole plan", (await world()) === before, await world());

// 3. Picking a device in the plan moves no tag.
await page.mouse.dblclick(vp.x + vp.width * 0.55, vp.y + vp.height * 0.45);
await wait(600);
const tags = () => page.evaluate(() => [...document.querySelectorAll("[data-viewport] svg.tag-bubble")].map((t) => { const r = t.getBoundingClientRect(); return `${r.x.toFixed(1)},${r.y.toFixed(1)},${r.width.toFixed(1)}`; }));
const device = page.locator("[data-viewport] [data-device-id] .figure-svg").nth(12);
const t0 = await tags();
const [dx, dy] = await centerOf(device);
await film("pick-device", () => page.mouse.click(dx, dy), 600);
const t1 = await tags();
const moved = t0.filter((b, i) => b !== t1[i]).length;
check("the device is picked", (await devicesPicked()) >= 1);
check("no tag moves when a device is picked", moved === 0, `${moved} of ${t0.length} moved`);

// 4. Every tag of a kind is one size, whatever its symbol's size.
const sizes = await page.evaluate(() => {
  const by = new Map();
  for (const d of document.querySelectorAll("[data-viewport] [data-device-id]")) {
    const name = d.querySelector("text.tb-name");
    const bubble = d.querySelector("svg.tag-bubble") ?? d.parentElement?.querySelector("svg.tag-bubble");
    if (!name) continue;
    const kind = (name.textContent.match(/^[A-Z]+/) ?? ["?"])[0];
    const h = Number(getComputedStyle(name).fontSize.replace("px", ""));
    by.set(kind, [...(by.get(kind) ?? []), `${h.toFixed(2)}|${d.dataset.widthIn}`]);
  }
  return Object.fromEntries([...by].map(([k, v]) => [k, [...new Set(v.map((x) => x.split("|")[0]))]]));
});
const uneven = Object.entries(sizes).filter(([, v]) => v.length > 1);
check("every tag of a kind has one text size", uneven.length === 0, JSON.stringify(sizes));
const all = [...new Set(Object.values(sizes).flat())];
// Isaiah (Oct 20): no tag bigger than another. One bubble size; a long tag's words shrink to fit it.
note("tag text sizes across kinds (long tags shrink to fit)", all.length === 1, all.join(" "));
const bubbles = await page.evaluate(() => [...new Set([...document.querySelectorAll("[data-viewport] svg.tag-bubble")].map((t) => t.getBoundingClientRect().height.toFixed(1)))]);
check("every tag bubble is one size", bubbles.length === 1, bubbles.join(" "));

// 5. Zoom feel, as Survey: chrome (grips) a fixed screen size, annotations scale with the paper, no long frames.
const grip = () => page.evaluate(() => { const g = document.querySelector("circle.handle.kit-dot"); if (!g) return 0; const r = g.getBoundingClientRect(); return Math.round(r.width * 10) / 10; });
const tagH = () => page.evaluate(() => document.querySelectorAll("[data-viewport] svg.tag-bubble")[12]?.getBoundingClientRect().height ?? 0);
const g0 = await grip();
const h0 = await tagH();
await page.evaluate(() => {
  globalThis.__long = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) globalThis.__long.push(Math.round(e.duration)); }).observe({ type: "long-animation-frame", buffered: false });
});
await film("zoom-feel", async () => {
  await page.mouse.move(dx, dy);
  await page.keyboard.down("Control");
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, -100);
    await wait(40);
  }
  await page.keyboard.up("Control");
});
const g1 = await grip();
const h1 = await tagH();
const long = await page.evaluate(() => globalThis.__long);
check("grips stay the same screen size while zooming", g0 > 0 && Math.abs(g1 - g0) < 0.6, `${g0} -> ${g1}`);
check("tags grow with the zoom, as ink on paper", h1 > h0 * 1.3, `${h0.toFixed(1)} -> ${h1.toFixed(1)}`);
check("no frame over 100 ms while zooming", long.every((ms) => ms <= 100), long.join(" "));

console.log("errors", errors);
await browser.close();
if (failed.length) {
  console.log(`${failed.length} failed`);
  process.exit(1);
}
