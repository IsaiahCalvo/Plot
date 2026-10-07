// Control sweep 4: each draw tool on the dock, used the way he draws with it
// on B01's plan, then issued. Sweep 1 pressed each tool's button; this checks
// the tool makes a thing that is kept in the job and prints on B01.
import { paperChange } from "./control-sweep-pdf.mjs";
import { armTool, clickAll, drawRoom, enterPlan, selectTool } from "./control-sweep-draw.mjs";
import { issued, pageOf, said, savedJob, wait } from "./control-sweep-r4-kit.mjs";

let baseline = null;
/** B01 as a fresh Sample School issues it: the same every time, so it is read once. */
async function b01Before(page, fresh) {
  if (!baseline) {
    baseline = pageOf(await issued(page), "B01");
    await fresh();
  }
  return baseline;
}

const job = async (page) => {
  const { selection, lastOpenSheetId, scheduleView, ...rest } = (await savedJob(page)) ?? {};
  void selection;
  void lastOpenSheetId;
  void scheduleView;
  return JSON.stringify(rest);
};

const L = (c) => [{ x: c.x - 250, y: c.y - 230 }, { x: c.x - 80, y: c.y - 230 }];
const BOX = (c) => [{ x: c.x - 250, y: c.y - 260 }, { x: c.x - 100, y: c.y - 180 }];
const TRI = (c) => [{ x: c.x - 250, y: c.y - 230 }, { x: c.x - 160, y: c.y - 290 }, { x: c.x - 70, y: c.y - 230 }];

/** How he draws with each tool: clicks, then Enter or typed words where the tool wants them. */
const GESTURES = {
  line: { points: L },
  arrow: { points: L },
  rectangle: { points: BOX },
  circle: { points: BOX },
  cloud: { points: BOX },
  arc: { points: TRI },
  polyline: { points: TRI, enter: true },
  polygon: { points: TRI, enter: true },
  // Pen streams like Freehand: he drags it.
  pen: { drag: true },
  dimension: { points: (c) => [...L(c), { x: c.x - 160, y: c.y - 270 }] },
  text: { points: (c) => [{ x: c.x - 220, y: c.y - 240 }], type: "Sweep four note" },
  callout: { points: (c) => [{ x: c.x - 200, y: c.y - 200 }, { x: c.x - 120, y: c.y - 260 }], type: "Sweep four" },
  pathway: { points: TRI, enter: true },
  matchline: { points: L, enter: true },
  wall: { room: true },
  opening: { room: true, points: (c) => [{ x: c.x - 150, y: c.y - 200 }, { x: c.x - 150, y: c.y - 160 }] },
  zone: { room: true, points: (c) => [{ x: c.x - 150, y: c.y - 100 }] },
  divider: { room: true, zone: true, points: (c) => [{ x: c.x - 150, y: c.y - 200 }, { x: c.x - 150, y: c.y }], enter: true },
  freehand: { drag: true },
};

async function draw(page, tool, how) {
  const c = await enterPlan(page);
  if (how.room) await drawRoom(page, c);
  if (how.zone) {
    await armTool(page, "zone");
    await page.mouse.click(c.x - 150, c.y - 100);
    await selectTool(page);
  }
  if (tool === "wall") return;
  await armTool(page, tool);
  if (how.drag) {
    await page.mouse.move(c.x - 250, c.y - 230);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) await page.mouse.move(c.x - 250 + i * 12, c.y - 230 + Math.sin(i / 2) * 20);
    await page.mouse.up();
  } else {
    await clickAll(page, how.points(c), 150);
  }
  if (how.type) {
    await page.keyboard.type(how.type);
    await page.keyboard.press("Escape");
  }
  if (how.enter) await page.keyboard.press("Enter");
  await wait(page, 500);
  await selectTool(page);
}

export const TOOL_CHECKS = Object.entries(GESTURES).map(([tool, how]) => ({
  control: `${tool} tool`,
  expected: "draws a thing that the job keeps and B01 prints",
  run: async (page, { fresh }) => {
    const before = await b01Before(page, fresh);
    const was = await job(page);
    await draw(page, tool, how);
    const kept = (await job(page)) !== was;
    const change = paperChange([before], [pageOf(await issued(page), "B01")]);
    return said(kept && change !== "", `${kept ? "the job keeps it" : "the job did not change"}; B01: ${change || "no change"}`);
  },
}));
