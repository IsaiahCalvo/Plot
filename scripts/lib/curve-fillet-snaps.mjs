// The curve fillet look's snap steps: Quadrant, Tangent from the last point,
// the deferred tangent (a Line started on a Circle), a Line tangent to two
// Circles, and the Snap menu's switches. The picture is taken while the mark
// shows, before the save.
import { circle, click, lineDist, made, placer, snapMark } from "./curve-fillet-draw.mjs";

const out = () => process.argv[2] ?? "docs/ui/curve-fillet";
const hover = async (page, q) => {
  await page.mouse.move(q.x - 6, q.y - 6);
  await page.mouse.move(q.x, q.y, { steps: 4 });
  await page.waitForTimeout(250);
};
const rim = (center, r, deg) => [center[0] + r * Math.cos((deg * Math.PI) / 180), center[1] + r * Math.sin((deg * Math.PI) / 180)];

/** A step that draws Circles, then runs `act` with the Line tool armed. */
const lineStep = (name, circles, act, expect) => ({
  name,
  shotBeforeSave: true,
  draw: async (page, kit) => {
    kit.p = await placer(page, kit.c);
    return made(page, async () => {
      for (const [center, r] of circles) await circle(page, kit.p, center, r);
    });
  },
  act: async (page, kit, ids, before) => {
    await kit.typeCommand("L");
    return act(page, kit, ids, before);
  },
  expect,
});

const touches = (lineGeom, c) => Math.abs(lineDist({ xIn: c.geom.cx, yIn: c.geom.cy }, lineGeom.a, lineGeom.b) - c.geom.r) < 0.01;

export const SNAP_STEPS = [
  lineStep("snap-quadrant", [[[0, 0], 0.45]], async (page, kit) => {
    await click(page, kit.p.at(-1.2, -0.9));
    await hover(page, kit.p.at(0.03, -0.47));
    return { mark: await snapMark(page) };
  }, (d, _was, f) => f.mark === "quadrant"),
  // From 1.2 off a 0.6 Circle the touch is 30° from a quadrant, clear of the Quadrant mark.
  lineStep("snap-tangent", [[[0.6, 0], 0.6]], async (page, kit) => {
    await click(page, kit.p.at(-0.6, 0));
    await hover(page, kit.p.at(0.3, -0.52));
    const mark = await snapMark(page);
    await click(page, kit.p.at(0.3, -0.52), 300);
    return { mark };
  }, (d, was, f) => f.mark === "tangent" && d.made.length === 1 && touches(d.made[0].geom, was[0])),
  lineStep("snap-deferred-tangent", [[[0, 0], 0.45]], async (page, kit) => {
    await hover(page, kit.p.at(...rim([0, 0], 0.47, 225)));
    const first = await snapMark(page);
    await click(page, kit.p.at(...rim([0, 0], 0.47, 225)), 250);
    await hover(page, kit.p.at(1.4, 0.9));
    await click(page, kit.p.at(1.4, 0.9), 300);
    return { first };
  }, (d, was, f) => f.first === "tangent" && d.made.length === 1 && touches(d.made[0].geom, was[0])),
  lineStep("snap-tangent-two-circles", [[[-0.9, 0], 0.5], [[0.9, 0], 0.4]], async (page, kit) => {
    await hover(page, kit.p.at(...rim([-0.9, 0], 0.52, 225)));
    await click(page, kit.p.at(...rim([-0.9, 0], 0.52, 225)), 250);
    await hover(page, kit.p.at(...rim([0.9, 0], 0.42, 315)));
    const second = await snapMark(page);
    await click(page, kit.p.at(...rim([0.9, 0], 0.42, 315)), 300);
    return { second };
  }, (d, was, f) => f.second === "tangent" && d.made.length === 1 && touches(d.made[0].geom, was[0]) && touches(d.made[0].geom, was[1])),
  {
    name: "snap-menu",
    ownShots: true,
    draw: async () => [],
    act: async (page) => {
      await page.click('[data-flyout="snap"]');
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${out()}/snap-menu-on.png` });
      await page.locator('[data-snap-kind="quadrant"]:visible').first().click();
      await page.waitForTimeout(400);
      if (!(await page.locator('[data-snap-kind="quadrant"]:visible').count())) await page.click('[data-flyout="snap"]');
      await page.waitForTimeout(300);
      const checked = await page.locator('[data-snap-kind="quadrant"]').first().getAttribute("aria-checked");
      const kinds = await page.$$eval("[data-snap-kind]", (els) => els.map((el) => el.getAttribute("data-snap-kind")));
      // The whole menu sits inside the window, so every switch can be reached.
      const fits = await page.$eval(".snap-menu", (el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= window.innerHeight && el.scrollHeight <= el.clientHeight + 1;
      });
      await page.screenshot({ path: `${out()}/snap-menu.png` });
      return { quadrantAfterClick: checked, kinds, fits };
    },
    expect: (_d, _was, f) => f.quadrantAfterClick === "false" && f.kinds.includes("tangent") && f.kinds.includes("quadrant") && f.fits,
  },
  {
    // Plot is a desktop app; at phone width the menu only must not push the page sideways.
    name: "snap-menu-390",
    ownShots: true,
    draw: async () => [],
    act: async (page) => {
      const was = page.viewportSize();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(600);
      const opener = page.locator('[data-flyout="snap"]:visible').first();
      if (await opener.count()) await opener.click();
      await page.waitForTimeout(400);
      const rows = await page.locator("[data-snap-kind]:visible").count();
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      await page.screenshot({ path: `${out()}/snap-menu-390.png` });
      await page.setViewportSize(was);
      return { rows, overflowX };
    },
    expect: (_d, _was, f) => !f.overflowX,
  },
];
