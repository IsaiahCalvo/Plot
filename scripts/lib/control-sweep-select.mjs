// Right-panel surfaces for each kind of thing you can select. Each setup draws
// the thing on Sheet B01's plan (or finds one) and selects it.
import { armTool, clickAll, clickCenterOf, drawRoom, enterPlan, panelKind, pickNewestShape, selectTool } from "./control-sweep-draw.mjs";

const RIGHT = ".region-right-rail";

export async function door(page, kind) {
  const c = await enterPlan(page);
  const corners = await drawRoom(page, c);
  await armTool(page, "opening");
  if (kind !== "door") await page.selectOption('select[data-wall-select="next-kind"]', kind).catch(() => {});
  await page.mouse.click(corners[0].x + 150, corners[0].y);
  // Then the side it swings to, inside the room.
  await page.waitForTimeout(150);
  await page.mouse.click(corners[0].x + 150, corners[0].y + 40);
  await page.waitForTimeout(300);
  await selectTool(page);
  await clickCenterOf(page, "[data-opening-id] .opening-hit");
}

export async function drawn(page, tool, points, kind = null) {
  const c = await enterPlan(page);
  await armTool(page, tool);
  await clickAll(page, points(c));
  await page.keyboard.press("Enter").catch(() => {});
  await selectTool(page);
  await pickNewestShape(page, kind);
}

export const line = (c) => [{ x: c.x - 250, y: c.y - 230 }, { x: c.x - 50, y: c.y - 230 }];
export const box = (c) => [{ x: c.x - 250, y: c.y - 260 }, { x: c.x - 100, y: c.y - 180 }];
export const tri = (c) => [{ x: c.x - 250, y: c.y - 230 }, { x: c.x - 150, y: c.y - 280 }, { x: c.x - 60, y: c.y - 230 }];

const pick = (name, setup, extra = {}) => ({ name: `Right panel: ${name}`, where: "right panel", root: RIGHT, deskShows: true, setup: async (page) => {
  await setup(page);
  const kind = await panelKind(page);
  if (!kind && !extra.anyPanel) throw new Error(`nothing selected (wanted ${name})`);
}, ...extra });

/** With a draw tool armed, the right panel holds the next shape's paint. */
const TOOLS = ["wall", "opening", "zone", "divider", "line", "polyline", "arc", "arrow", "rectangle", "circle", "polygon", "cloud", "dimension", "callout", "text", "pathway", "matchline", "pen"];

export const TOOL_SURFACES = TOOLS.map((tool) => ({
  name: `Right panel, ${tool} tool armed`,
  where: "right panel",
  root: RIGHT,
  setup: async (page) => {
    await enterPlan(page);
    await armTool(page, tool);
  },
}));

export const SELECTION_SURFACES = [
  pick("device", async (page) => {
    await enterPlan(page);
    await clickCenterOf(page, "[data-viewport-world] [data-device-id]");
  }),
  pick("wall", async (page) => {
    const c = await enterPlan(page);
    const corners = await drawRoom(page, c);
    await page.mouse.click(corners[0].x + 150, corners[0].y);
    await page.waitForTimeout(400);
  }),
  pick("door", (page) => door(page, "door")),
  pick("window", (page) => door(page, "window")),
  pick("zone", async (page) => {
    const c = await enterPlan(page);
    const corners = await drawRoom(page, c);
    await armTool(page, "zone");
    await page.mouse.click(corners[0].x + 150, corners[0].y + 100);
    await selectTool(page);
    await page.mouse.click(corners[0].x + 150, corners[0].y + 60);
    await page.waitForTimeout(400);
  }),
  pick("line", (page) => drawn(page, "line", line)),
  pick("arrow", (page) => drawn(page, "arrow", line)),
  pick("polyline", (page) => drawn(page, "polyline", tri)),
  pick("rectangle", (page) => drawn(page, "rectangle", box)),
  pick("circle", (page) => drawn(page, "circle", box)),
  pick("cloud", (page) => drawn(page, "cloud", box)),
  pick("dimension", (page) => drawn(page, "dimension", (c) => [...line(c), { x: c.x - 150, y: c.y - 260 }])),
  pick("text", async (page) => {
    const c = await enterPlan(page);
    await armTool(page, "text");
    await page.mouse.click(c.x - 200, c.y - 240);
    await page.keyboard.type("Test note");
    await page.keyboard.press("Escape");
    await selectTool(page);
    await clickCenterOf(page, "[data-text-shape]");
  }),
  pick("callout", async (page) => {
    const c = await enterPlan(page);
    await armTool(page, "callout");
    await clickAll(page, [{ x: c.x - 200, y: c.y - 200 }, { x: c.x - 120, y: c.y - 260 }]);
    await page.keyboard.type("Callout");
    await page.keyboard.press("Escape");
    await selectTool(page);
    await clickCenterOf(page, "[data-text-shape]");
  }),
  pick("several devices", async (page) => {
    await enterPlan(page);
    const devices = page.locator("[data-viewport-world] [data-device-id]");
    for (const [i, mod] of [[0, []], [1, ["Shift"]], [2, ["Shift"]]]) {
      const b = await devices.nth(i).boundingBox();
      // page.mouse.click has no modifiers option: hold Shift on the keyboard instead.
      for (const key of mod) await page.keyboard.down(key);
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      for (const key of mod) await page.keyboard.up(key);
      await page.waitForTimeout(200);
    }
  }),
  // In Sheet mode a press on a Device picks the Viewport frame (frame-pick.ts); an empty spot of the plan
  // picks nothing. The pick is screen-only and the right rail redesign shows the page with it, not a
  // Viewport card: the setup checks the frame shows picked instead (sweep 6).
  pick("viewport", async (page) => {
    await clickCenterOf(page, "[data-viewport-world] [data-device-id]");
    if (!(await page.locator("[data-viewport-edge].is-picked").count())) throw new Error("the Viewport frame is not picked");
  }, { anyPanel: true }),
  pick("title block", async (page) => {
    const b = await page.locator("[data-title-block]").first().boundingBox();
    await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(500);
  }),
  pick("table", async (page) => {
    await page.locator('[data-open-sheet="G4"]:visible').first().click();
    await page.waitForTimeout(800);
    // A table Sheet shows the table's own panel (Made by Plot, Lock, In the set) with nothing picked.
  }, { anyPanel: true }),
];
