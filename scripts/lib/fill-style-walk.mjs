// The steps of scripts/fill-style-look.mjs.
import { armTool, enterPlan, pickNewestShape, selectTool } from "./control-sweep-draw.mjs";
import { jobs, SCHOOL, waitForJobs } from "./site-walk-kit.mjs";

const onDesk = (page) => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");

export async function shapesNow(page) {
  const id = await onDesk(page);
  const job = (await jobs(page))[SCHOOL];
  return job?.sections.flatMap((s) => s.sheets).find((s) => s.id === id)?.shapes ?? [];
}

const rail = ".region-right-rail";

export async function openSwatch(page, which) {
  await page.locator(`${rail} [data-fs-swatch="${which}"]`).first().click();
  await page.waitForSelector(".fs-color-pop");
}

export async function pickType(page, value) {
  await page.locator(`${rail} [data-fs-type]`).first().click();
  await page.waitForSelector(".fs-type-menu");
  await page.locator(`.fs-type-menu [data-value="${value}"]`).click();
  await page.waitForTimeout(500);
}

export async function typeField(page, which, value) {
  const field = page.locator(`${rail} [data-fs-${which}]`).first();
  await field.fill(value);
  await field.press("Enter");
  await page.waitForTimeout(500);
}

async function drawRect(page, c, dx, dy, phone) {
  // The phone dock has no Rectangle face; its key still arms it.
  if (phone) await page.keyboard.press("r");
  else await armTool(page, "rectangle");
  await page.mouse.click(c.x + dx, c.y + dy);
  await page.mouse.click(c.x + dx + 160, c.y + dy + 100);
  await page.waitForTimeout(400);
}

/** Phone width only must not break (AGENTS.md): a hatched rectangle seeded into the job shows, and nothing scrolls sideways. */
async function phoneWalk(t) {
  const { page, check, shot } = t;
  await page.evaluate(async (key) => {
    // The site keeps a job only after its first edit: start from the seed it opened.
    const all = JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem(key) ?? "{}");
    const job = all["Sample School/Sample School.plt"] ?? (await (await fetch("seed/sample-school.json")).json());
    all["Sample School/Sample School.plt"] = job;
    const sheet = job.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
    sheet.shapes.push({ id: "phone-rect", layerId: sheet.shapes[0]?.layerId ?? "shapes", stroke: { weightIn: 0.02, dash: [], color: "#d32f2f" }, geom: { kind: "rectangle", a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 4 } }, fill: { kind: "hatch", pattern: "BRICK", color: "#1e6fd9", scale: 0.5, angleDeg: 0 } });
    localStorage.setItem(key, JSON.stringify(all));
  }, "plot.site.plots.v1");
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await page.waitForTimeout(1500);
  check(await page.locator('[data-shape-id="phone-rect"] [data-fill-pattern="BRICK"]').count() === 1, "the phone desk draws the brick hatch");
  await shot("phone-desk");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(wide <= 0, `no sideways scroll on the phone (${wide}px)`);
}

export default async function walk(t) {
  const { page, check, shot, wait } = t;
  if (t.phone) return phoneWalk(t);
  const c = await enterPlan(page);
  const before = (await shapesNow(page)).length;
  await drawRect(page, c, t.phone ? -120 : -420, t.phone ? -120 : -260, t.phone);
  if (t.phone) await page.keyboard.press("Escape");
  else await selectTool(page);
  await pickNewestShape(page);
  const shapes = await shapesNow(page);
  check(shapes.length === before + 1 && shapes.at(-1).geom.kind === "rectangle", "drew a rectangle");
  const rect = shapes.at(-1).id;
  check(await page.locator(`${rail} [data-fs-type]`).isVisible(), "the Style section shows a Fill row");
  check(await page.locator(`${rail} [data-fs-swatch="line"]`).isVisible(), "and an Outline row with a swatch");
  await shot("rect-picked");

  // Solid blue through the popover's preset, then the outline red by hex.
  await openSwatch(page, "fill");
  await shot("color-popover");
  await page.locator('.fs-color-pop [data-pick="#1e6fd9"]').click();
  await wait(600);
  let mine = (await shapesNow(page)).find((s) => s.id === rect);
  check(mine?.fill?.kind === "solid" && mine.fill.color === "#1e6fd9", `a preset fills it solid blue (${JSON.stringify(mine?.fill)})`);
  check((await page.locator(`[data-shape-id="${rect}"] .shape-fill`).getAttribute("fill")) === "#1e6fd9", "the desk paints it blue");
  await openSwatch(page, "line");
  const hex = page.locator(".fs-color-pop .fs-hex input");
  await hex.fill("zz12");
  await hex.press("Enter");
  check(await page.locator(".fs-color-pop .fs-pop-error").isVisible(), "a bad hex says how to type one, and changes nothing");
  await shot("bad-hex");
  await hex.fill("D32F2F");
  await hex.press("Enter");
  await wait(600);
  mine = (await shapesNow(page)).find((s) => s.id === rect);
  check(mine?.stroke.color === "#d32f2f", `the outline turns red (${mine?.stroke.color})`);
  check(!(await page.locator(".fs-color-pop").count()), "Enter closes the popover");

  if (t.phone) {
    // Phone width only must not break: the type list fits and the page does not scroll sideways.
    await page.locator(`${rail} [data-fs-type]`).first().click();
    await page.waitForSelector(".fs-type-menu");
    const box = await page.locator(".fs-type-menu").boundingBox();
    check(box && box.x >= 0 && box.x + box.width <= 390, "the type list fits the phone width");
    await shot("phone-type-menu");
    await page.keyboard.press("Escape");
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, `no sideways scroll on the phone (${wide}px)`);
    return;
  }
  const { default: more } = await import("./fill-style-walk2.mjs");
  await more({ ...t, c, rect });
}
