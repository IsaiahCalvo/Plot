// Isaiah's first round of test-site bugs (2026-10-02), used the way he would
// at 1440 wide on the built test site. Serve dist-site first, then:
//   npm run site:build
//   python3 -m http.server 8731 --directory dist-site
//   node scripts/isaiah-bugs-1-walk.mjs http://localhost:8731 <shots dir>
// 1. Symbols zoom with the page: symbol/paper and tag/paper ratios hold at
//    three zooms, mid-gesture and settled, in Sheet and Viewport mode.
// 2. Every tag shows at every zoom.
// 3. Sheet mode: a click on a Device picks the Viewport frame, not the Device;
//    a double-click enters Viewport mode with that Device picked.
// 4. Dragging a route point changes its length in the panel and on the desk
//    before the release.
// 5. No pointer position readout.
// Exits 1 when any step fails.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/isaiah-bugs-1-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const results = [];
const report = (step, ok, note = "") => {
  results.push({ step, ok });
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= tol * Math.max(Math.abs(a), Math.abs(b));

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM, ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

/** Sizes on screen: a symbol, its tag and the paper (Sheet) or the plan (Viewport). */
const sizes = () =>
  page.evaluate(() => {
    const marks = [...document.querySelectorAll(".device-layer .device-mark")];
    const mark = marks[3].getBoundingClientRect();
    const tag = marks[3].querySelector(".device-label").getBoundingClientRect();
    const paper = document.querySelector("[data-paper]").getBoundingClientRect();
    const plan = (document.querySelector("[data-viewport-world] .shape-layer") ?? document.querySelector("[data-viewport-world]")).getBoundingClientRect();
    const shown = marks.filter((m) => {
      const label = m.querySelector(".device-label");
      const box = label?.getBoundingClientRect();
      return label && getComputedStyle(label).visibility === "visible" && box.width > 0 && box.height > 0;
    }).length;
    return { mark: mark.width, tag: tag.width, paper: paper.width, plan: plan.width, shown, total: marks.length };
  });

/** Ctrl + wheel notches over the paper's middle; `settle` waits for the gesture to rest. */
async function zoom(notches, settle = true) {
  const box = await page.locator("[data-viewport]").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.down("Control");
  for (let i = 0; i < Math.abs(notches); i += 1) {
    await page.mouse.wheel(0, notches > 0 ? -100 : 100);
    await page.waitForTimeout(30);
  }
  await page.keyboard.up("Control");
  if (settle) await page.waitForTimeout(700);
}

// 5. No pointer readout, wherever the pointer is on the paper.
{
  const box = await page.locator("[data-paper]").boundingBox();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4);
  await page.waitForTimeout(200);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45);
  await page.waitForTimeout(200);
  const readout = await page.evaluate(() => {
    const text = document.querySelector("[data-canvas-readout]")?.textContent ?? "";
    return { node: document.querySelectorAll("[data-status-cursor]").length, coords: /\bx\s+[-\d]/.test(text) || /Plan x|Paper x/.test(document.body.innerText) };
  });
  report("no pointer position on screen", readout.node === 0 && !readout.coords, JSON.stringify(readout));
  await shot(page, "05-no-cursor-readout");
}

// 1 and 2 in Sheet mode: three zooms, ratios against the paper, every tag shown.
{
  const rows = [];
  for (const [step, notches] of [["fit", 0], ["in", 4], ["far in", 4]]) {
    if (notches) {
      await zoom(notches, false);
      const mid = await sizes();
      await page.waitForTimeout(700);
      const settled = await sizes();
      rows.push({ step, mid, settled });
    } else {
      const settled = await sizes();
      rows.push({ step, mid: settled, settled });
    }
    await shot(page, `01-sheet-zoom-${step.replace(" ", "-")}`);
  }
  const first = rows[0].settled;
  const markOk = rows.every((r) => near(r.settled.mark / r.settled.paper, first.mark / first.paper) && near(r.mid.mark / r.mid.paper, r.settled.mark / r.settled.paper));
  const tagOk = rows.every((r) => near(r.settled.tag / r.settled.paper, first.tag / first.paper, 0.04) && near(r.mid.tag / r.mid.paper, r.settled.tag / r.settled.paper, 0.04));
  const note = rows.map((r) => `${r.step}: paper ${r.settled.paper.toFixed(0)}px symbol/paper ${(r.settled.mark / r.settled.paper * 1000).toFixed(3)}‰ tag/paper ${(r.settled.tag / r.settled.paper * 1000).toFixed(3)}‰`).join(" | ");
  report("Sheet mode: symbols scale with the paper (no jump on settle)", markOk, note);
  report("Sheet mode: tags scale with the paper", tagOk);
  report("Sheet mode: every tag shows at every zoom", rows.every((r) => r.settled.shown === r.settled.total && r.mid.shown === r.mid.total), rows.map((r) => `${r.step} ${r.settled.shown}/${r.settled.total}`).join(", "));
  await zoom(-8);
  // Zoomed far out, below fit: tags still show (no declutter).
  await zoom(-3);
  const far = await sizes();
  report("Sheet mode: tags show zoomed far out", far.shown === far.total, `${far.shown}/${far.total} at paper ${far.paper.toFixed(0)}px`);
  await shot(page, "02-sheet-zoomed-out-tags");
  await zoom(3);
}

// 3. Sheet mode: a click on a Device picks the Viewport frame; a double-click
//    enters Viewport mode with that Device picked.
const state = () =>
  page.evaluate(() => ({
    focus: document.querySelector("[data-desk]")?.dataset.focus,
    picked: [...document.querySelectorAll(".device-mark.is-selected")].map((m) => m.dataset.deviceId),
    frame: document.querySelector("[data-viewport-edge]")?.classList.contains("is-picked") ?? false,
  }));
{
  const deviceId = await page.locator(".device-layer .device-mark").nth(6).getAttribute("data-device-id");
  const center = async (id = deviceId) => {
    const b = await page.locator(`.device-layer .device-mark[data-device-id="${id}"]`).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  let at = await center();
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(500);
  const click = await state();
  report("Sheet mode: a click on a Device picks the Viewport frame", click.focus === "sheet" && click.picked.length === 0 && click.frame, JSON.stringify(click));
  await shot(page, "03-sheet-click-device-picks-frame");
  // A drag on it in Sheet mode moves nothing.
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 40, at.y + 30, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const after = await center();
  const moved = Math.hypot(after.x - at.x, after.y - at.y);
  report("Sheet mode: a drag on a Device does not move it", moved < 1, `moved ${moved.toFixed(1)} px`);
  await page.mouse.dblclick(after.x, after.y);
  await page.waitForTimeout(900);
  const dbl = await state();
  report("double-click on a Device enters Viewport mode with it picked", dbl.focus === "viewport" && dbl.picked.length === 1 && dbl.picked[0] === deviceId && !dbl.frame, JSON.stringify(dbl));
  await shot(page, "03-double-click-enters-viewport");
  // Inside Viewport mode a click picks a Device as before.
  const other = await page.locator(".device-layer .device-mark").nth(9).getAttribute("data-device-id");
  at = await center(other);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(500);
  const inside = await state();
  report("Viewport mode: a click picks the Device", inside.picked.length === 1 && inside.picked[0] === other, JSON.stringify(inside));
}

// 1 and 2 in Viewport mode: the plan camera zooms; symbols keep their size against the plan.
{
  const rows = [];
  for (const notches of [0, 3, 3]) {
    if (notches) await zoom(notches, false);
    const mid = await sizes();
    await page.waitForTimeout(700);
    rows.push({ mid, settled: await sizes() });
  }
  const first = rows[0].settled;
  const ok = rows.every((r) => near(r.settled.mark / r.settled.plan, first.mark / first.plan) && near(r.mid.mark / r.mid.plan, r.settled.mark / r.settled.plan));
  const tags = rows.every((r) => near(r.settled.tag / r.settled.plan, first.tag / first.plan, 0.04));
  report("Viewport mode: symbols scale with the plan", ok, rows.map((r) => `plan ${r.settled.plan.toFixed(0)}px symbol/plan ${((r.settled.mark / r.settled.plan) * 1000).toFixed(3)}‰`).join(" | "));
  report("Viewport mode: tags scale with the plan and all show", tags && rows.every((r) => r.settled.shown === r.settled.total));
  await shot(page, "01-viewport-zoomed-in");
  await zoom(-6);
}

// 4. Drag a route's point: its length changes in the panel and beside the point before the release.
{
  // The first route's first leg, read off the desk in client px.
  const route = await page.evaluate(() => {
    const layer = document.querySelector("[data-pathway-layer]");
    const g = layer?.querySelector(".pathway[data-pathway]");
    const d = g?.querySelector("path")?.getAttribute("d") ?? "";
    const nums = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    if (!layer || nums.length < 4) return null;
    const r = layer.getBoundingClientRect();
    const k = r.width / layer.viewBox.baseVal.width;
    return { id: g.dataset.pathway, a: { x: r.left + nums[0] * k, y: r.top + nums[1] * k }, b: { x: r.left + nums[2] * k, y: r.top + nums[3] * k } };
  });
  if (!route) {
    report("a route to drag", false, "no Pathway on B1");
  } else {
    const { a, b } = route;
    await page.mouse.click((a.x + b.x) / 2, (a.y + b.y) / 2);
    await page.waitForTimeout(600);
    const lengthOf = () => page.evaluate((id) => document.querySelector(`[data-live-length="pathway:${id}"]`)?.textContent ?? null, route.id);
    const runs = () => page.evaluate(() => [...document.querySelectorAll('[data-live-length^="run:"]')].map((n) => n.textContent).join(","));
    const pill = () => page.evaluate(() => document.querySelector("[data-route-length]")?.textContent ?? null);
    const before = await lengthOf();
    const runsBefore = await runs();
    const grip = page.locator(`[data-pathway-grip="${route.id}"]`).last();
    const g = await grip.boundingBox();
    const seen = [];
    if (g) {
      const gx = g.x + g.width / 2;
      const gy = g.y + g.height / 2;
      await page.mouse.move(gx, gy);
      await page.mouse.down();
      for (let i = 1; i <= 4; i += 1) {
        await page.mouse.move(gx + i * 30, gy + i * 4, { steps: 3 });
        await page.waitForTimeout(120);
        seen.push({ panel: await lengthOf(), pill: await pill(), runs: await runs() });
        if (i === 2) await shot(page, "04-route-drag-mid");
      }
      await page.mouse.up();
      await page.waitForTimeout(500);
    }
    const settled = await lengthOf();
    const panelMoves = seen.length > 0 && seen.every((s) => s.panel && s.panel !== before) && new Set(seen.map((s) => s.panel)).size >= 3;
    report("route drag: the panel's length changes during the drag", panelMoves, `before ${before} · mid ${seen.map((s) => s.panel).join(" → ")} · after ${settled}`);
    report("route drag: a length pill rides beside the point", seen.every((s, i) => s.pill === seen[i].panel), seen.map((s) => s.pill).join(" → "));
    report("route drag: the pill goes on release, the panel keeps the last length", (await pill()) === null && settled === seen.at(-1)?.panel);
    console.log(`     served Devices' cable: before ${runsBefore} · mid ${seen.map((s) => s.runs).join(" → ")}`);
    await shot(page, "04-route-drag-released");
  }
}

if (errors.length) report("no page errors", false, errors.join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
