// Drawing helpers for the curve fillet look: every Shape drawn by hand on a
// blank Sheet, laid out in units from a spot left of the plan's middle.
import { shapesNow, typeCommand } from "./control-sweep-r5-kit.mjs";
import { wait } from "./control-sweep-r4-kit.mjs";

/**
 * Screen px per paper inch, found the way he would: a probe Line 200 px long,
 * read back from the saved job, then undone. Drawings are laid out in units
 * of `U` paper inches so they read at the Sheet's fit zoom.
 */
export const U = 2.5;
export async function placer(page, c) {
  const base = { x: c.x - 250, y: c.y - 120 };
  const probe = await made(page, async () => {
    await typeCommand(page, "L");
    await click(page, base);
    await click(page, { x: base.x + 200, y: base.y });
    await putDown(page);
  });
  const g = (await shapesNow(page)).find((s) => s.id === probe[0])?.geom;
  const ppi = g ? 200 / Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn) : 23;
  await page.keyboard.press("Control+z");
  await wait(page, 400);
  const k = ppi * U;
  return { ppi, at: (dx, dy) => ({ x: base.x + dx * k, y: base.y + dy * k }) };
}

/** A length in drawing units, as he types it on a Sheet with no scale: paper inches. */
export const typed = (units) => String(Math.round(units * U * 1000) / 1000);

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
