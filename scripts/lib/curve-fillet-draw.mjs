// Drawing helpers for the curve fillet look: every Shape drawn by hand, in
// paper inches from a spot left of the plan's middle, through the plan's own
// screen matrix (control sweep 5's screenOf).
import { shapesNow, typeCommand } from "./control-sweep-r5-kit.mjs";
import { wait } from "./control-sweep-r4-kit.mjs";

/** The screen point of a plan point (inches), through the Shape layer's own SVG matrix (96 px an inch). */
const screenOf = (page, p) =>
  page.evaluate(({ x, y }) => {
    const svg = [...document.querySelectorAll("[data-viewport-world] [data-shape-layer]")].find((el) => el.getClientRects().length);
    const m = svg.getScreenCTM();
    return { x: x * 96 * m.a + y * 96 * m.c + m.e, y: x * 96 * m.b + y * 96 * m.d + m.f };
  }, { x: p.xIn, y: p.yIn });

/** Where paper inches (dx, dy) from the spot land on screen. */
export async function placer(page, c) {
  // Zoom the plan in on the empty paper above the building, so an inch is big enough to see.
  await page.mouse.move(c.x - 250, c.y - 170);
  // Ctrl and the wheel zoom, as in Rayon; the wheel alone pans.
  await page.keyboard.down("Control");
  for (let i = 0; i < 4; i += 1) {
    await page.mouse.wheel(0, -240);
    await wait(page, 150);
  }
  await page.keyboard.up("Control");
  await wait(page, 400);
  const o = await screenOf(page, { xIn: 0, yIn: 0 });
  const x1 = await screenOf(page, { xIn: 1, yIn: 0 });
  const ppi = Math.hypot(x1.x - o.x, x1.y - o.y);
  console.log(JSON.stringify({ ppi: Math.round(ppi) }));
  const base = { x: c.x - 250, y: c.y - 170 };
  return { ppi, at: (dx, dy) => ({ x: base.x + dx * ppi, y: base.y + dy * ppi }) };
}

const click = async (page, p, gap = 180) => {
  await page.mouse.click(p.x, p.y);
  await wait(page, gap);
};

const putDown = async (page) => {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(page, 250);
};

/** The ids of the Shapes `draw` makes, in the order it makes them. */
export async function made(page, draw) {
  const before = new Set((await shapesNow(page)).map((s) => s.id));
  await draw();
  return (await shapesNow(page)).filter((s) => !before.has(s.id)).map((s) => s.id);
}

export async function line(page, p, a, b) {
  await typeCommand(page, "L");
  await click(page, p.at(...a));
  await click(page, p.at(...b));
  await putDown(page);
}

export async function circle(page, p, center, r) {
  await typeCommand(page, "C");
  await click(page, p.at(...center));
  await click(page, p.at(center[0] + r, center[1]));
  await putDown(page);
}

export async function arc3(page, p, a, m, b) {
  await typeCommand(page, "U");
  for (const q of [a, m, b]) await click(page, p.at(...q));
  await putDown(page);
}

export async function polyline(page, p, points) {
  await typeCommand(page, "PL");
  for (const q of points) await click(page, p.at(...q), 150);
  await page.keyboard.press("Enter");
  await wait(page, 250);
  await putDown(page);
}

export async function rectangle(page, p, a, b) {
  await typeCommand(page, "REC");
  await click(page, p.at(...a));
  await click(page, p.at(...b));
  await putDown(page);
}

/** The snap mark on the plan now, if any: its kind and whether it waits (three dots). */
export const snapMark = (page) =>
  page.evaluate(() => {
    const glyph = [...document.querySelectorAll(".snap-glyph")].find((el) => el.getClientRects().length);
    return glyph ? glyph.getAttribute("data-snap-kind") : null;
  });

/** Distance from a point to the infinite line through a and b. */
export const lineDist = (c, a, b) =>
  Math.abs((b.xIn - a.xIn) * (c.yIn - a.yIn) - (b.yIn - a.yIn) * (c.xIn - a.xIn)) / Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);

export { click };
