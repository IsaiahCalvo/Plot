// Control sweep 4: the surfaces sweeps 1 to 3 never reached, and the right
// panels' Style, Fill, hatch and color controls again, this time issued and
// read back (sweep 1 pressed them without a PDF). Checks that do what he
// would, start to end, live in control-sweep-r4-*.mjs.
import { box, door, drawn, line, tri } from "./control-sweep-select.mjs";
import { clickCenterOf, drawRoom, enterPlan, panelKind } from "./control-sweep-draw.mjs";
import { COMMON_SKIP, openSchedule, openSheet } from "./control-sweep-sheets.mjs";
import { addView } from "./turned-view-kit.mjs";
import { R4_CHECKS } from "./control-sweep-r4-checks.mjs";
import { DONE_CHECKS } from "./control-sweep-r4-done.mjs";
import { DONE_CHECKS_2 } from "./control-sweep-r4-done2.mjs";
import { setStatus } from "./control-sweep-r4-kit.mjs";
import { COMMAND_CHECKS } from "./control-sweep-r4-commands.mjs";
import { TOOL_CHECKS } from "./control-sweep-r4-tools.mjs";

const RIGHT = ".region-right-rail";
const wait = (page, ms) => page.waitForTimeout(ms);

/**
 * One section of a picked thing's right panel, issued and compared: its Style
 * (or, for a Door, a Zone or a Device, the rows that print) reaches paper or
 * it is offpaper. Sweep 1 pressed the rest (Layer, X and Y, Delete).
 */
const onPaper = (name, setup, sect = "style") => ({ name: `Right panel on paper: ${name}`, where: "right panel", root: `${RIGHT} [data-pp-sect=${sect}]`, round: 4, pdf: true, deskShows: true, skip: [...COMMON_SKIP, "data-pp-fold=", "data-pp-kind"], setup: async (page) => {
  await setup(page);
  if (!(await panelKind(page))) throw new Error(`nothing selected (wanted ${name})`);
} });

const wall = async (page) => {
  const c = await enterPlan(page);
  const corners = await drawRoom(page, c);
  await page.mouse.click(corners[0].x + 150, corners[0].y);
  await wait(page, 400);
  return corners;
};

const zone = async (page) => {
  const c = await enterPlan(page);
  const corners = await drawRoom(page, c);
  const { armTool, selectTool } = await import("./control-sweep-draw.mjs");
  await armTool(page, "zone");
  await page.mouse.click(corners[0].x + 150, corners[0].y + 100);
  await selectTool(page);
  await page.mouse.click(corners[0].x + 150, corners[0].y + 60);
  await wait(page, 400);
};

const text = (tool) => async (page) => {
  const c = await enterPlan(page);
  const { armTool, clickAll, selectTool } = await import("./control-sweep-draw.mjs");
  await armTool(page, tool);
  await clickAll(page, tool === "callout" ? [{ x: c.x - 200, y: c.y - 200 }, { x: c.x - 120, y: c.y - 260 }] : [{ x: c.x - 200, y: c.y - 240 }]);
  await page.keyboard.type(tool === "callout" ? "Callout" : "Test note");
  await page.keyboard.press("Escape");
  await selectTool(page);
  await clickCenterOf(page, "[data-text-shape]");
};

const device = async (page) => {
  await enterPlan(page);
  await clickCenterOf(page, "[data-viewport-world] [data-device-id]");
};

const devices = async (page) => {
  await enterPlan(page);
  const all = page.locator("[data-viewport-world] [data-device-id]");
  for (let i = 0; i < 3; i += 1) {
    const b = await all.nth(i).boundingBox();
    if (i) await page.keyboard.down("Shift");
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    if (i) await page.keyboard.up("Shift");
    await wait(page, 200);
  }
};

const view = async (page) => {
  await openSheet(page, "B1");
  await addView(page);
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.click(frame.x + 4, frame.y + 4);
  await wait(page, 600);
};

const PICKS = [
  ["wall", wall],
  ["door", (page) => door(page, "door"), "modify"],
  ["zone", zone, "selection"],
  ["line", (page) => drawn(page, "line", line)],
  ["arrow", (page) => drawn(page, "arrow", line)],
  ["polyline", (page) => drawn(page, "polyline", tri)],
  ["rectangle", (page) => drawn(page, "rectangle", box)],
  ["circle", (page) => drawn(page, "circle", box)],
  ["cloud", (page) => drawn(page, "cloud", box)],
  ["dimension", (page) => drawn(page, "dimension", (c) => [...line(c), { x: c.x - 150, y: c.y - 260 }])],
  ["text", text("text")],
  ["callout", text("callout")],
  ["device", device, "properties"],
  ["several devices", devices, "modify"],
];

/** A menu opened on a picked thing: `setup` picks it, `open` right-clicks it where the setup clicked. */
const rightClick = (name, setup, at) => menu(name, async (page) => {
  const spot = await at(page);
  await page.mouse.click(spot.x, spot.y, { button: "right" });
  await wait(page, 400);
}, { setup, pdf: true });
const centerOf = (selector) => async (page) => {
  const b = await page.locator(selector).last().boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const newestShapeSpot = (page) => page.evaluate(() => {
  const marks = [...document.querySelectorAll("[data-viewport-world] [data-shape-id]")];
  const path = marks.at(-1)?.querySelector("path, line, rect, ellipse, polyline, polygon");
  const p = path.getPointAtLength(path.getTotalLength() * 0.37);
  const m = path.getScreenCTM();
  return { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f };
});

const statusMenu = async (page) => {
  await page.locator("[data-sel-bar=status]:visible").first().click();
};
const menu = (name, open, extra = {}) => ({ name, where: "menu or dialog", root: "body", round: 4, open, skip: COMMON_SKIP, ...extra });
const bar = (name, setup) => ({ name: `Selection bar (${name})`, where: "desk", root: "[data-selection-bar]", round: 4, pdf: true, skip: COMMON_SKIP, setup });

export const ROUND4_SURFACES = [
  ...PICKS.map(([name, setup, sect]) => onPaper(name, setup, sect)),
  // The paint pickers on a wall and a circle (sweep 2 tried a rectangle's), issued and compared.
  ...[["wall", wall], ["circle", (page) => drawn(page, "circle", box)]].flatMap(([name, setup]) => [
    menu(`Color popover: fill, ${name}`, async (page) => page.locator("[data-fs-swatch=fill]:visible").first().click(), { setup, pdf: true, deskShows: true }),
    menu(`Color popover: outline, ${name}`, async (page) => page.locator("[data-fs-swatch=line]:visible").first().click(), { setup, pdf: true, deskShows: true }),
    menu(`Fill type and hatch menu, ${name}`, async (page) => page.locator("[data-fs-type]:visible").first().click(), { setup, pdf: true, deskShows: true }),
  ]),
  // Context menus sweep 1 to 3 never opened.
  rightClick("Rectangle context menu", (page) => drawn(page, "rectangle", box), newestShapeSpot),
  rightClick("Door context menu", (page) => door(page, "door"), centerOf("[data-opening-id] .opening-hit")),
  rightClick("Text context menu", text("text"), centerOf("[data-text-shape]")),
  rightClick("Several Devices context menu", devices, centerOf("[data-viewport-world] [data-device-id] >> nth=2")),
  menu("Page tab context menu, locked G04", async (page) => {
    await page.locator('[data-sheet-tab="G4"]').click({ button: "right" });
  }, { setup: async (page) => {
    await openSheet(page, "G4");
    await page.locator("[data-pc-lock]:visible").first().click();
    await wait(page, 700);
  } }),
  // The selection bar on each kind of pick (sweep 1 tried a Device's only).
  bar("device", device),
  menu("Selection bar Status menu, one Device", statusMenu, { setup: device, pdf: true }),
  menu("Selection bar Status menu, several Devices", statusMenu, { setup: devices, pdf: true }),
  bar("several devices", devices),
  bar("wall", wall),
  bar("rectangle", (page) => drawn(page, "rectangle", box)),
  bar("door", (page) => door(page, "door")),
  bar("text", text("text")),
  // The Demolition List: a Device set to Remove first, so it has a row.
  { name: "Schedule card: demo, with removed Devices", where: "schedule card", root: ".schedule-card", round: 4, pdf: true, extra: ".schedule-card .jss_worksheet tbody tr:first-child td[data-x]", skip: ["jss_textarea", "sc-grid-sink"], setup: async (page) => {
    await setStatus(page, 0, "Remove");
    await openSchedule(page, "demo");
  } },
  // Left panels sweep 1 pressed before they grew Lock, Detach and the closet pole.
  ...["sheets", "layers", "schedules"].map((panel) => ({ name: `Left panel on paper: ${panel}`, where: "left panel", root: "[data-left-panel-host]", round: 4, pdf: true, skip: COMMON_SKIP, setup: async (page) => {
    await page.locator(`[data-left-panel="${panel}"]`).first().evaluate((el) => el.click());
    await wait(page, 400);
  } })),
  { name: "Every Done", where: "desk", round: 4, checks: [...DONE_CHECKS, ...DONE_CHECKS_2] },
  { name: "Command line, every action", where: "dock", round: 4, checks: COMMAND_CHECKS },
  { name: "Dock draw tools, drawn and issued", where: "dock", round: 4, checks: TOOL_CHECKS },
  { name: "Start to end, sweep 4", where: "whole job", round: 4, checks: R4_CHECKS },
];

/** Sweep 1 surfaces whose insides grew since (Status on the Device menu and the right panel). */
export const RERUN4 = ["Device context menu"];
