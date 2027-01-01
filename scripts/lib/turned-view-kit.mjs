// Pieces of scripts/turned-view-look.mjs: the Sample School's B01 with an added view, turned by
// writing the job the site keeps (the card offers quarter turns; `plot viewport set --rotate 30`
// is the agent's way), and the live view's own map from plan inches to client px.
import { SCHOOL, STORE, jobs, sheetOf } from "./site-walk-kit.mjs";

export const school = async (page) => (await jobs(page))[SCHOOL];
export const views = async (page) => sheetOf(await school(page), "B1").enlargedPlans ?? [];

/** Add a view around SW-1-01 from the command line, the way viewports-look.mjs does. */
export async function addView(page) {
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(200);
  await page.keyboard.type("viewport");
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  const seed = await page.evaluate(async () => (await fetch("seed/sample-school.json")).json());
  const sw = seed.devices.find((x) => x.name === "SW-1-01").placement;
  const r = await page.evaluate(() => {
    const el = document.querySelector("[data-paper]");
    const box = el.getBoundingClientRect();
    return { l: box.left, t: box.top, z: box.width / el.offsetWidth };
  });
  const at = (x, y) => ({ x: r.l + (0.28 + x) * 96 * r.z, y: r.t + (0.28 + y) * 96 * r.z });
  const a = at(sw.xIn - 1.6, sw.yIn - 1.1);
  const b = at(sw.xIn + 1.8, sw.yIn + 1.4);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(900);
}

/**
 * Turn the first added view by writing the saved job, then reload: what `plot viewport set --rotate` does.
 * Round 12's run measured a view that opened upright (its pictures show the plan square inside the
 * frame), so its marquee and library drop were measured through a turn the page did not have; round 13
 * could not make that happen on a fresh build. So wait for the new view to be saved before writing,
 * check that the turn held, and the look stops (see liveTurn) when the live view is not turned.
 */
export async function turnView(page, deg) {
  for (let i = 0; i < 25 && !(await views(page)).length; i += 1) await page.waitForTimeout(200);
  await page.waitForTimeout(600);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.evaluate(({ key, file, deg }) => {
      const all = JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem(key));
      const sheet = all[file].sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
      sheet.enlargedPlans[0].rotationDeg = deg;
      localStorage.setItem(key, JSON.stringify(all));
    }, { key: STORE, file: SCHOOL, deg });
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 30000 });
    await page.waitForTimeout(1500);
    await page.click('[data-sheet-tab="B1"]');
    await page.waitForTimeout(1000);
    if ((await views(page))[0]?.rotationDeg === deg) return;
  }
  throw new Error(`the view's turn did not hold at ${deg}°`);
}

/** The live view's turn, read off its world transform (0 when it shows upright). */
export const liveTurn = (transform) => Number(/rotate\((-?[\d.]+)deg\)/.exec(transform ?? "")?.[1] ?? 0);

/** Double-click the added view to work inside it. */
export async function enterView(page) {
  const paper = await page.locator("[data-paper]").boundingBox();
  await page.mouse.click(paper.x + 10, paper.y + 10);
  await page.waitForTimeout(300);
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.dblclick(frame.x + frame.width * 0.5, frame.y + frame.height * 0.5);
  await page.waitForTimeout(1500);
  return page.evaluate(() => ({
    live: document.querySelector("[data-viewport]")?.getAttribute("data-live-viewport") ?? null,
    transform: document.querySelector("[data-viewport-world]")?.style.transform ?? "",
  }));
}

/** Client px of a plan point (Viewport inches) through the live view: its frame, then its turned world. */
export function planToClient(page, xIn, yIn) {
  return page.evaluate(([x, y]) => {
    const hit = document.querySelector("[data-viewport]");
    const world = hit.querySelector("[data-viewport-world]");
    const r = hit.getBoundingClientRect();
    const z = r.width / hit.offsetWidth;
    const m = new DOMMatrix(getComputedStyle(world).transform);
    const p = m.transformPoint(new DOMPoint(x * 96, y * 96));
    return { x: r.left + (p.x + world.offsetLeft) * z, y: r.top + (p.y + world.offsetTop) * z };
  }, [xIn, yIn]);
}

export const deviceNamed = async (page, name) => (await school(page)).devices.find((d) => d.name === name);
export const shapesOf = async (page) => sheetOf(await school(page), "B1").shapes ?? [];
export const off = (a, b) => Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 10) / 10;
