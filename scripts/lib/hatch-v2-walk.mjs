// The steps of scripts/hatch-v2-look.mjs.
import { armTool, enterPlan, selectTool } from "./control-sweep-draw.mjs";
import { shapesNow, pickType } from "./fill-style-walk.mjs";

const rail = ".region-right-rail";
const regions = async (page) => (await shapesNow(page)).filter((s) => s.geom.kind === "polyline" && s.geom.region === "hatch");
const ghost = (page) => page.locator("[data-hatch-ghost]").count();
const status = (page) => page.evaluate(() => document.querySelector("[data-status], .status-text, .cmd-prompt")?.textContent?.trim() ?? "");

async function typed(page, letters) {
  await page.keyboard.type(letters);
  await page.waitForTimeout(150);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
}

/**
 * A 360 x 160 px rectangle split by a line, a circle in its left half. Returns its corner.
 * The line starts 20 px above the rectangle, so the rectangle sits 40 px under the plan's top
 * edge: at 1366 x 768 a corner at c.y - 270 put the line's first click off the plan, and no
 * line was drawn.
 */
async function drawSetup(page, c) {
  const top = await page.evaluate(() => document.querySelector("[data-viewport]")?.getBoundingClientRect().top ?? 0);
  const o = { x: c.x - 380, y: Math.max(c.y - 270, Math.ceil(top) + 40) };
  await armTool(page, "rectangle");
  await page.mouse.click(o.x, o.y);
  await page.mouse.click(o.x + 360, o.y + 160);
  await page.waitForTimeout(300);
  await armTool(page, "line");
  await page.mouse.click(o.x + 220, o.y - 20);
  await page.mouse.click(o.x + 220, o.y + 180);
  await page.waitForTimeout(300);
  await selectTool(page);
  await armTool(page, "circle");
  await page.mouse.click(o.x + 100, o.y + 80);
  await page.mouse.click(o.x + 140, o.y + 80);
  await page.waitForTimeout(300);
  await selectTool(page);
  // Nothing picked: the rail shows the armed tool's own paint.
  await page.mouse.click(o.x + 300, o.y + 320);
  await page.keyboard.press("Escape");
  return o;
}

async function phoneWalk(t) {
  const { page, check, shot } = t;
  const c = await enterPlan(page);
  const o = { x: c.x - 120, y: c.y - 120 };
  await page.keyboard.press("r");
  await page.keyboard.press("Enter");
  await page.mouse.click(o.x, o.y);
  await page.mouse.click(o.x + 160, o.y + 100);
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await typed(page, "h");
  await page.mouse.click(o.x + 60, o.y + 50);
  await page.waitForTimeout(500);
  check((await regions(page)).length >= 1, "the phone desk hatches a rectangle with one tap");
  await shot("phone-hatched");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(wide <= 0, `no sideways scroll on the phone (${wide}px)`);
}

export default async function walk(t) {
  const { page, check, shot, wait } = t;
  if (t.phone) return phoneWalk(t);
  const c = await enterPlan(page);
  const lines = async () => (await shapesNow(page)).filter((s) => s.geom.kind === "line").length;
  const linesBefore = await lines();
  const o = await drawSetup(page, c);
  check((await lines()) === linesBefore + 1, "the split line is drawn");
  await shot("setup");

  await typed(page, "h");
  check((await page.evaluate(() => document.querySelector("[data-desk]")?.closest("[data-tool]")?.getAttribute("data-tool") ?? document.querySelector(".desk")?.getAttribute("data-tool"))) === "hatch", "H arms Hatch");
  check((await page.locator(`${rail} [data-fs-type][data-fs-tool="hatch"], ${rail} [data-fs-tool="hatch"] [data-fs-type]`).count()) > 0, "the rail shows the Hatch tool's Fill");
  check((await page.locator(`${rail} [data-next-paint="weight"][data-tool="hatch"]`).count()) === 0, "and no outline weight: a hatch has no outline");
  await shot("hatch-armed");

  await page.mouse.move(o.x + 40, o.y + 140);
  await wait(400);
  check((await ghost(page)) === 1, "hovering inside shows the area a click fills");
  await shot("hover-left");
  await page.mouse.move(o.x + 100, o.y + 80);
  await wait(400);
  await shot("hover-circle");

  const before = (await regions(page)).length;
  await page.mouse.click(o.x + 40, o.y + 140);
  await wait(600);
  let now = await regions(page);
  check(now.length === before + 1, "a click inside lays a hatch region");
  check(now.at(-1)?.geom.holes?.length === 1, `the circle inside is left empty (${now.at(-1)?.geom.holes?.length ?? 0} hole)`);
  check(now.at(-1)?.fill?.pattern === "ANSI31", `its first Fill is ANSI31 (${JSON.stringify(now.at(-1)?.fill)})`);
  await shot("left-hatched");

  // Once placed, the region is picked (as every Plot tool leaves its work). H again, then
  // Brick for the tool: the rail's Fill now belongs to the tool, not the region.
  await page.keyboard.press("Escape");
  await typed(page, "h");
  await pickType(page, "BRICK");
  await page.mouse.click(o.x + 300, o.y + 80);
  await wait(600);
  now = await regions(page);
  check(now.at(-1)?.fill?.pattern === "BRICK", `the next click uses the pattern picked in the rail (${now.at(-1)?.fill?.pattern})`);
  check(now.at(-2)?.fill?.pattern === "ANSI31", "and the first region keeps its own ANSI31");
  await page.keyboard.press("Escape");
  await typed(page, "h");
  await page.mouse.click(o.x + 100, o.y + 80);
  await wait(600);
  now = await regions(page);
  check(now.length === before + 3 && !now.at(-1)?.geom.holes, "a click inside the circle fills the circle alone");
  await shot("three-regions");

  // Break it: a click outside any closed area adds nothing and says why.
  await page.keyboard.press("Escape");
  await typed(page, "h");
  await page.mouse.click(o.x + 60, o.y + 200);
  await wait(500);
  check((await regions(page)).length === before + 3, "a click outside any closed area adds nothing");
  await shot("outside-refused");
  console.log("     status:", await status(page));

  // Undo and redo, one step each.
  await page.keyboard.press("Control+z");
  await wait(500);
  check((await regions(page)).length === before + 2, "Ctrl+Z takes the last hatch away");
  await page.keyboard.press("Control+Shift+z");
  await wait(500);
  check((await regions(page)).length === before + 3, "Ctrl+Shift+Z puts it back");

  // Pick by the inside; the edge line keeps its own pick.
  await selectTool(page);
  await page.mouse.click(o.x + 40, o.y + 140);
  await wait(500);
  const picked = await page.locator("[data-viewport-world] .shape-mark.is-selected").getAttribute("data-shape-id").catch(() => null);
  check(now.some((r) => r.id === picked), "a click inside picks the region");
  await shot("region-picked");
  await page.mouse.click(o.x + 220, o.y + 60);
  await wait(500);
  const line = await page.locator("[data-viewport-world] .shape-mark.is-selected").getAttribute("data-shape-id").catch(() => null);
  check(!now.some((r) => r.id === line) && line !== null, "a click on the split line picks the line, not the hatch");
  await shot("line-picked");

  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  check((await regions(page)).length === before + 3, "the regions come back after a reload");
  check((await page.locator("[data-viewport-world] [data-fill-pattern='BRICK']").count()) >= 1, "and the desk draws them");
  await shot("after-reload");
}
