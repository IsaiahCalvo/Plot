// Door and room numbers: pick the walk's door, type its number in the right
// panel, then the room's; try an empty number and one far too long; undo and
// redo. The job's room is 2..6 by 15..18 in, its door on the south wall.
import { clickPaper, readJob, sheetOf, toScreen, waitForJob } from "./match-lines-kit.mjs";

const doorOf = (job) => sheetOf(job, "B1").shapes.flatMap((s) => (s.geom.kind === "wall" ? s.geom.openings : [])).find((o) => o.id === "walk-door");
const zoneOf = (job) => sheetOf(job, "B1").shapes.find((s) => s.geom.kind === "zone");

async function typeField(page, selector, value) {
  await page.click(selector, { clickCount: 3 });
  await page.keyboard.press("Control+a");
  if (value) await page.keyboard.type(value);
  else await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter");
}

async function pickDoor(page) {
  await page.keyboard.press("Escape");
  await clickPaper(page, 4.05, 17.75);
  await page.waitForSelector('[data-wall-edit="door-number"]', { timeout: 3000 }).catch(() => {});
}

async function pickRoom(page) {
  await page.keyboard.press("Escape");
  await clickPaper(page, 2.8, 15.6);
  await page.waitForSelector('[data-wall-edit="zone-number"]', { timeout: 3000 }).catch(() => {});
}

const roomShot = async (ctx, page, name) => {
  const p = await toScreen(page, 4, 16.5);
  const q = await toScreen(page, 6.4, 18.4);
  const half = Math.max(150, q.x - p.x);
  await ctx.shot(page, name, { clip: { x: p.x - half, y: p.y - half, width: half * 2, height: half * 2 } });
};

export async function checkDoorNumber(ctx, page, file) {
  await pickDoor(page);
  const field = await page.$('[data-wall-edit="door-number"]');
  ctx.report("door-panel-has-number", Boolean(field));
  await typeField(page, '[data-wall-edit="door-number"]', "104A");
  let job = await waitForJob(file, (j) => doorOf(j)?.number === "104A");
  ctx.report("door-number-saved", doorOf(job)?.number === "104A", { door: doorOf(job) });
  const tag = await page.evaluate(() => document.querySelector(".door-tag text")?.textContent ?? null);
  ctx.report("door-tag-on-desk", tag === "104A", { tag });
  await ctx.shot(page, "door-picked-panel");
  await page.keyboard.press("Escape");
  await roomShot(ctx, page, "door-tag");
  // Far too long: the field stops at 8 characters, as the tag does.
  await pickDoor(page);
  await typeField(page, '[data-wall-edit="door-number"]', "104A-NORTH-STAIR");
  job = await waitForJob(file, (j) => doorOf(j)?.number !== "104A");
  ctx.report("long-door-number-stops-at-8", doorOf(job)?.number === "104A-NOR", { number: doorOf(job)?.number });
  await page.keyboard.press("Escape");
  await roomShot(ctx, page, "door-tag-long");
  // Empty takes the number and the tag off.
  await pickDoor(page);
  await typeField(page, '[data-wall-edit="door-number"]', "");
  job = await waitForJob(file, (j) => !doorOf(j)?.number);
  const tags = await page.evaluate(() => document.querySelectorAll(".door-tag").length);
  ctx.report("empty-door-number-clears", !doorOf(job)?.number && tags === 0, { door: doorOf(job), tags });
  await pickDoor(page);
  await typeField(page, '[data-wall-edit="door-number"]', "104A");
  await waitForJob(file, (j) => doorOf(j)?.number === "104A");
}

export async function checkRoomNumber(ctx, page, file) {
  await pickRoom(page);
  await typeField(page, '[data-wall-edit="zone-number"]', "104");
  let job = await waitForJob(file, (j) => zoneOf(j)?.geom.number === "104");
  const lines = await page.evaluate(() => [...document.querySelectorAll(".zone-tag text")].map((n) => n.textContent));
  ctx.report("room-number-under-name", zoneOf(job)?.geom.number === "104" && lines[0] === "Office" && lines[1] === "104", { lines });
  await ctx.shot(page, "room-picked-panel");
  await page.keyboard.press("Escape");
  await roomShot(ctx, page, "room-and-door");
  await pickRoom(page);
  await typeField(page, '[data-wall-edit="zone-number"]', "");
  job = await waitForJob(file, (j) => !zoneOf(j)?.geom.number);
  ctx.report("empty-room-number-clears", !zoneOf(job)?.geom.number);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  job = await waitForJob(file, (j) => zoneOf(j)?.geom.number === "104");
  ctx.report("undo-brings-room-number-back", zoneOf(job)?.geom.number === "104");
  await page.keyboard.press("Control+z");
  job = await waitForJob(file, (j) => !zoneOf(j)?.geom.number);
  await page.keyboard.press("Control+Shift+z");
  job = await waitForJob(file, (j) => zoneOf(j)?.geom.number === "104");
  ctx.report("redo-sets-it-again", zoneOf(job)?.geom.number === "104");
  return readJob(file);
}
