// Control sweep 3: working inside a view turned 30° (marquee, drag, resize,
// a library drop). Each gesture starts on a fresh Sample School with a view
// added around SW-1-01 on B01 and turned 30°, and says what should happen
// and what did. Built on turned-view-kit.mjs, the turned-view look's pieces.
import { addView, deviceNamed, enterView, liveTurn, off, planToClient, shapesOf, turnView } from "./turned-view-kit.mjs";

const wait = (page, ms) => page.waitForTimeout(ms);

async function drag(page, a, b, steps = 8) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps });
  await page.mouse.up();
  await wait(page, 900);
}

/** B01 with a view around SW-1-01, turned 30°, and the person working inside it. */
export async function insideTurned(page, deg = 30) {
  await page.click('[data-sheet-tab="B1"]');
  await wait(page, 800);
  await addView(page);
  await turnView(page, deg);
  const live = await enterView(page);
  if (liveTurn(live.transform) !== deg) throw new Error(`the view shows ${liveTurn(live.transform)}°, not ${deg}°`);
}

async function placementAfter(page, name, before) {
  let now = (await deviceNamed(page, name)).placement;
  for (let i = 0; i < 20 && JSON.stringify(now) === JSON.stringify(before); i += 1) {
    await wait(page, 200);
    now = (await deviceNamed(page, name)).placement;
  }
  return now;
}

/** Toward the view's middle, so a dragged Device stays inside the view. */
async function inward(page, from, px) {
  const fb = await page.locator("[data-viewport]").boundingBox();
  const t = { x: fb.x + fb.width / 2 - from.x, y: fb.y + fb.height / 2 - from.y };
  const n = Math.hypot(t.x, t.y) || 1;
  return { x: from.x + (t.x / n) * px, y: from.y + (t.y / n) * px };
}

export const TURNED_GESTURES = [
  {
    control: "Marquee around SW-1-01",
    expected: "picks SW-1-01, the Device that looks inside the box",
    run: async (page) => {
      const sw = (await deviceNamed(page, "SW-1-01")).placement;
      const c = await planToClient(page, sw.xIn, sw.yIn);
      await drag(page, { x: c.x - 45, y: c.y - 45 }, { x: c.x + 45, y: c.y + 45 });
      const picked = await page.$$eval("[data-viewport] .device-mark.is-selected", (els) => els.map((el) => el.getAttribute("aria-label")?.split(",")[0]));
      return { happened: picked.length ? `picked ${picked.join(", ")}` : "picked nothing", ok: picked.includes("SW-1-01") };
    },
  },
  {
    control: "Drag SW-1-01 70 px",
    expected: "the Device lands under the cursor",
    run: async (page) => {
      const before = (await deviceNamed(page, "SW-1-01")).placement;
      const from = await planToClient(page, before.xIn, before.yIn);
      const to = await inward(page, from, 70);
      await drag(page, from, to, 10);
      const now = await placementAfter(page, "SW-1-01", before);
      const miss = off(await planToClient(page, now.xIn, now.yIn), to);
      return { happened: `landed ${miss} px from the cursor`, ok: miss <= 6 };
    },
  },
  {
    control: "Resize SW-1-01 from its corner",
    expected: "the Device grows the way the handle is pulled",
    run: async (page) => {
      const before = (await deviceNamed(page, "SW-1-01")).placement;
      const c = await planToClient(page, before.xIn, before.yIn);
      await page.mouse.click(c.x, c.y);
      await wait(page, 500);
      const boxes = [];
      for (const h of await page.locator("[data-resize-handle]").all()) boxes.push(await h.boundingBox());
      const hb = boxes.filter(Boolean).sort((a, b) => b.x + b.y - (a.x + a.y))[0];
      if (!hb) return { happened: "no resize handle on the picked Device", ok: false };
      const hc = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 };
      const out = { x: hc.x - c.x, y: hc.y - c.y };
      const n = Math.hypot(out.x, out.y) || 1;
      await drag(page, hc, { x: hc.x + (out.x / n) * 10, y: hc.y + (out.y / n) * 10 }, 6);
      const now = await placementAfter(page, "SW-1-01", before);
      const grew = now.widthIn > before.widthIn && now.heightIn > before.heightIn;
      return { happened: `${before.widthIn.toFixed(3)} x ${before.heightIn.toFixed(3)} in became ${now.widthIn.toFixed(3)} x ${now.heightIn.toFixed(3)} in`, ok: grew };
    },
  },
  {
    control: "Drop a library block",
    expected: "the block lands with its middle under the click",
    run: async (page) => {
      await page.locator('[data-left-panel="stencil"][aria-pressed="false"]').first().click().catch(() => {});
      await wait(page, 300);
      await page.locator("[data-stencil-tab='libraries']").first().click().catch(() => {});
      await wait(page, 300);
      const card = page.locator(".lib-card:visible").first();
      if (!(await card.count())) return { happened: "no library card in the Stencil", ok: false };
      const count = (await shapesOf(page)).length;
      await card.click();
      await wait(page, 300);
      const frame = await page.locator("[data-viewport]").boundingBox();
      const at = { x: frame.x + frame.width * 0.6, y: frame.y + frame.height * 0.4 };
      await page.mouse.move(at.x, at.y, { steps: 4 });
      await wait(page, 200);
      await page.mouse.click(at.x, at.y);
      await wait(page, 900);
      const shapes = await shapesOf(page);
      const middle = shapes.length > count ? shapes.at(-1)?.geom?.at : null;
      const miss = middle ? off(await planToClient(page, middle.xIn, middle.yIn), at) : null;
      return { happened: middle ? `placed, ${miss} px from the click` : `shapes ${count} became ${shapes.length}`, ok: miss !== null && miss <= 8 };
    },
  },
];
