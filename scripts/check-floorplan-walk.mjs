// Floor plan control check (2026-10-22): proves the fixes in
// docs/ui/control-check-2026-10-22/floorplan.md on B01 of the Sample School.
//   npm run site:build && (cd dist-site && python3 -m http.server 8821) &
//   node scripts/check-floorplan-walk.mjs http://localhost:8821/
import { chromium } from "playwright";

const [base = "http://localhost:8821/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
const paints = () => page.evaluate(() => ({ ...globalThis.__plotPaints }));
const zoom = () => page.evaluate(() => document.querySelector("[data-zoom-value]")?.textContent.trim());
const picked = () => page.evaluate(() => document.querySelectorAll(".device-mark.is-selected").length);
const focus = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.focus);
const tool = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.tool);

await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await page.click('[data-sheet-tab="B1"]');
await wait(1200);
const vp = await page.locator("[data-viewport]").first().boundingBox();
const bare = { x: vp.x + vp.width * 0.08, y: vp.y + vp.height * 0.9 };
const device = () => page.evaluate(() => {
  const v = document.querySelector("[data-viewport]").getBoundingClientRect();
  const r = [...document.querySelectorAll(".device-mark")].map((n) => n.getBoundingClientRect()).filter((b) => b.x > v.x + 100 && b.y > v.y + 100 && b.right < v.right - 100 && b.bottom < v.bottom - 100)[3];
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
await page.mouse.dblclick(bare.x, bare.y);
await wait(600);

// 1. The right-click menu gives the keys back when it closes.
let d = await device();
await page.mouse.click(d.x, d.y, { button: "right" });
await wait(400);
await page.keyboard.press("Escape");
await wait(300);
const z0 = await zoom();
await page.keyboard.press("Control+Equal");
await wait(700);
check("Esc on the right-click menu, then Ctrl+= zooms the plan", (await zoom()) !== z0, `${z0} -> ${await zoom()}`);
await page.keyboard.press("Control+Minus");
await wait(700);

// 2. Done lets go of the pick.
d = await device();
await page.mouse.click(d.x, d.y);
await wait(400);
const before = await picked();
await page.locator("[data-edit-done]").first().click();
await wait(500);
check("Done leaves the plan and lets go of the pick", before === 1 && (await picked()) === 0 && (await focus()) === "sheet", `picked ${before} -> ${await picked()}, focus ${await focus()}`);

// 3. A Dimension is placed, picked and back on Select in one paint.
await page.mouse.dblclick(bare.x, bare.y);
await wait(600);
await page.mouse.move(bare.x + 200, bare.y - 100);
await page.keyboard.type("d");
await page.keyboard.press("Space");
await wait(300);
const o = { x: bare.x + 30, y: bare.y - 10 };
await page.mouse.click(o.x, o.y);
await wait(150);
await page.mouse.click(o.x + 80, o.y);
await wait(150);
const p0 = await paints();
await page.mouse.click(o.x + 40, o.y - 20);
await wait(600);
const p1 = await paints();
const dimPaints = (p1.full ?? 0) - (p0.full ?? 0) + (p1.patch ?? 0) - (p0.patch ?? 0);
check("a Dimension finishes in one paint, back on Select", dimPaints === 1 && (await tool()) === "select", `${dimPaints} paints, tool ${await tool()}`);
await page.keyboard.press("Escape");
await wait(300);

// 4. Snap menu switches patch; no full paint.
await page.click('[data-flyout="snap"]');
await wait(300);
const s0 = await paints();
for (const row of ["[data-object-track-toggle]", "[data-polar-track-toggle]", '[data-snap-kind="midpoint"]', "[data-polar-toggle]"]) {
  await page.click(`[role=menu] ${row}`);
  await wait(250);
  await page.click(`[role=menu] ${row}`);
  await wait(250);
}
await page.keyboard.press("Escape");
await wait(200);
await page.keyboard.press("F10");
await wait(250);
await page.keyboard.press("F10");
await wait(250);
const s1 = await paints();
check("Snap menu switches and F10 never rebuild the app", (s1.full ?? 0) === (s0.full ?? 0), `${(s1.full ?? 0) - (s0.full ?? 0)} full paints`);
await page.click('[data-flyout="snap"]');
await wait(300);
await page.click("[role=menu] [data-snap-toggle]");
await wait(300);
const hidden = await page.evaluate(() => {
  const row = document.querySelector('[role=menu] [data-snap-toggle][role="menuitemcheckbox"]');
  const ic = row?.querySelector(".ic");
  return row?.getAttribute("aria-checked") === "false" && ic && getComputedStyle(ic).visibility === "hidden";
});
check("Snapping off hides its check", Boolean(hidden));
await page.click("[role=menu] [data-snap-toggle]");
await wait(200);

// 5. A small Device's tag still drags when its grip pads reach over it.
await page.keyboard.press("Escape");
await wait(200);
const small = await page.evaluate(() => {
  const v = document.querySelector("[data-viewport]").getBoundingClientRect();
  const m = [...document.querySelectorAll(".device-mark")].filter((n) => {
    const r = n.getBoundingClientRect();
    return n.querySelector(".device-label") && r.width < 12 && r.x > v.x + 150 && r.y > v.y + 150 && r.right < v.right - 150 && r.bottom < v.bottom - 150;
  })[0];
  if (!m) return null;
  const r = m.getBoundingClientRect();
  const t = m.querySelector(".device-label").getBoundingClientRect();
  return { id: m.dataset.deviceId, d: { x: r.x + r.width / 2, y: r.y + r.height / 2 }, w: r.width, t: { x: t.x + t.width / 2, y: t.y + t.height / 2 } };
});
if (small) {
  await page.mouse.click(small.d.x, small.d.y);
  await wait(400);
  await page.mouse.move(small.t.x, small.t.y);
  await page.mouse.down();
  await page.mouse.move(small.t.x + 40, small.t.y - 30, { steps: 10 });
  await page.mouse.up();
  await wait(800);
  const after = await page.evaluate((id) => {
    const m = document.querySelector(`.device-mark[data-device-id="${id}"]`);
    const t = m.querySelector(".device-label").getBoundingClientRect();
    return { x: t.x + t.width / 2, w: m.getBoundingClientRect().width };
  }, small.id);
  check("a small Device's tag drags instead of resizing it", after.x - small.t.x > 20 && Math.abs(after.w - small.w) < 0.5, `tag moved ${Math.round(after.x - small.t.x)} px, width ${small.w.toFixed(1)} -> ${after.w.toFixed(1)}`);
  await page.keyboard.press("Control+z");
  await wait(400);
} else {
  check("a small Device with a tag is on the plan", false);
}

// 6. Hatch fills, picks and is back on Select in one paint.
{
  const r = { x: bare.x + 150, y: bare.y - 90 };
  await page.mouse.move(r.x + 300, r.y);
  await page.keyboard.type("rec");
  await page.keyboard.press("Space");
  await wait(300);
  await page.mouse.click(r.x, r.y);
  await wait(150);
  await page.mouse.click(r.x + 100, r.y + 60);
  await wait(600);
  await page.keyboard.press("Escape");
  await wait(300);
  await page.keyboard.type("h");
  await page.keyboard.press("Space");
  await wait(400);
  await page.mouse.move(r.x + 50, r.y + 30, { steps: 3 });
  await wait(300);
  const h0 = await paints();
  await page.mouse.click(r.x + 50, r.y + 30);
  await wait(600);
  const h1 = await paints();
  const n = (h1.full ?? 0) - (h0.full ?? 0) + (h1.patch ?? 0) - (h0.patch ?? 0);
  const undo = await page.evaluate(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label"));
  check("Hatch fills in one paint, back on Select", n === 1 && (await tool()) === "select" && undo === "Undo Hatch", `${n} paints, tool ${await tool()}, ${undo}`);
}

// 7. Show in Layers opens the Layers pane in place.
await page.keyboard.press("Escape");
await wait(300);
d = await device();
await page.mouse.click(d.x, d.y);
await wait(400);
// One Device keeps its Layer row under More.
await page.locator('.region-right-rail button:has-text("More")').first().click();
await wait(300);
const l0 = await paints();
const jump = page.locator(".region-right-rail [data-layer-jump]").first();
await jump.click();
await wait(600);
const l1 = await paints();
const toast = await page.evaluate(() => document.querySelector(".toast")?.textContent?.trim() ?? "");
check("Show in Layers opens the pane without rebuilding the app", (l1.full ?? 0) === (l0.full ?? 0) && / in Layers$/.test(toast), `${(l1.full ?? 0) - (l0.full ?? 0)} full paints, toast "${toast}"`);

// 8. F8 Ortho holds a line level; Shift held flips it (AutoCAD ORTHOMODE).
{
  await page.keyboard.press("Escape");
  await wait(300);
  const p0 = await paints();
  await page.keyboard.press("F8");
  await wait(400);
  const p1 = await paints();
  const box = async (shift, y) => {
    const s = { x: bare.x + 330, y };
    await page.mouse.move(s.x + 200, s.y);
    await page.keyboard.type("l");
    await page.keyboard.press("Space");
    await wait(300);
    await page.mouse.click(s.x, s.y);
    await wait(150);
    if (shift) await page.keyboard.down("Shift");
    await page.mouse.move(s.x + 100, s.y - 40, { steps: 4 });
    await wait(150);
    await page.mouse.click(s.x + 100, s.y - 40);
    await wait(500);
    if (shift) await page.keyboard.up("Shift");
    await page.keyboard.press("Escape");
    await wait(300);
    return page.evaluate(() => Math.round([...document.querySelectorAll("[data-shape-id]")].at(-1).getBoundingClientRect().height));
  };
  const held = await box(false, bare.y - 20);
  const flipped = await box(true, bare.y - 120);
  await page.keyboard.press("F8");
  await wait(300);
  check("F8 Ortho holds a line level, Shift flips it, no full paint", held === 0 && flipped === 40 && (p1.full ?? 0) === (p0.full ?? 0), `heights ${held} and ${flipped} px, ${(p1.full ?? 0) - (p0.full ?? 0)} full paints`);
}

// 9. An added view goes live and back without rebuilding the app, its plan held sharp.
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await wait(1500);
await page.click('[data-sheet-tab="B1"]');
await wait(1200);
await page.locator("[data-open-command-line]:visible").first().click();
await page.keyboard.type("Add a view");
await wait(300);
await page.keyboard.press("Enter");
await wait(500);
const a = { x: vp.x + vp.width * 0.6, y: vp.y + vp.height * 0.6 };
await page.mouse.move(a.x, a.y);
await page.mouse.down();
await page.mouse.move(a.x + 80, a.y + 60, { steps: 6 });
await page.mouse.up();
await wait(1500);
await page.keyboard.press("Escape");
await wait(1200);
const f = await page.locator("[data-enlarged-plan]").first().boundingBox();
await page.mouse.click(f.x + f.width / 2, f.y + f.height / 2);
await wait(600);
const v0 = await paints();
await page.mouse.dblclick(f.x + f.width / 2, f.y + f.height / 2);
await wait(1500);
const v1 = await paints();
const seeded = await page.evaluate(() => Boolean(document.querySelector("[data-live-viewport] .underlay-detail[data-seed]")));
check("double-click into an added view: no full paint, its sharp picture kept", (v1.full ?? 0) === (v0.full ?? 0) && seeded && (await focus()) === "viewport", `${(v1.full ?? 0) - (v0.full ?? 0)} full paints, picture kept ${seeded}`);
await page.keyboard.press("Escape");
await wait(800);
const v2 = await paints();
check("Esc out of the added view: no full paint", (v2.full ?? 0) === (v1.full ?? 0) && (await focus()) === "sheet", `${(v2.full ?? 0) - (v1.full ?? 0)} full paints, focus ${await focus()}`);

check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
process.exit(failed ? 1 : 0);
