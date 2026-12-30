// Every surface the control sweep walks. `setup` runs on a fresh Sample
// School (Sheet B01 open); `root` is where its controls live. `deskShows`
// means a pick there must change the desk, not just the saved job.
import { SELECTION_SURFACES, TOOL_SURFACES } from "./control-sweep-select.mjs";
import { MENU_SURFACES } from "./control-sweep-menus.mjs";
import { SCHEDULE_SURFACES, SHEET_SURFACES } from "./control-sweep-sheets.mjs";
import { MORE_SURFACES, RERUN } from "./control-sweep-more.mjs";
import { RERUN3, ROUND3_SURFACES } from "./control-sweep-round3.mjs";
import { RERUN4, ROUND4_SURFACES } from "./control-sweep-round4.mjs";
import { ROUND5_SURFACES } from "./control-sweep-round5.mjs";
import { ROUND6_SURFACES } from "./control-sweep-round6.mjs";
import { RAIL_SURFACES } from "./control-sweep-rail.mjs";
import { ROUND8_SURFACES } from "./control-sweep-round8.mjs";
import { ROUND9_SURFACES } from "./control-sweep-round9.mjs";

const LEFT_PANELS = ["sheets", "layers", "stencil", "schedules", "typicals", "closets", "links", "notes", "markups", "history"];

export const openLeft = async (page, panel) => {
  await page.locator(`[data-left-panel="${panel}"]`).first().evaluate((el) => el.click());
  await page.waitForTimeout(400);
};

const FIRST = [
  { name: "Page tabs", where: "top of the desk", root: ".region-canvas-top" },
  { name: "Left rail", where: "left edge", root: ".region-left-rail" },
  { name: "Right panel, nothing selected", where: "right panel", root: ".region-right-rail", deskShows: false },
  { name: "Bottom dock", where: "bottom dock", root: ".region-tool-bar" },
  ...LEFT_PANELS.map((panel) => ({
    name: `Left panel: ${panel}`,
    where: "left panel",
    root: "[data-left-panel-host]",
    setup: (page) => openLeft(page, panel),
  })),
  ...SELECTION_SURFACES,
  ...TOOL_SURFACES,
  ...MENU_SURFACES,
];

// Sweep 1's surfaces (round 1), then sweep 2's; a round-1 surface named in RERUN runs in round 2 too.
// Sweep 3 runs its own surfaces, and earlier ones named in RERUN3 (they ask a question).
const rounds = (surface, more) => ({ ...surface, rounds: [...(surface.rounds ?? [String(surface.round ?? 1)]), ...more] });
export const SURFACES = [
  ...FIRST.map((surface) => (RERUN.includes(surface.name) ? { ...surface, rounds: ["1", "2"] } : surface)),
  ...SHEET_SURFACES,
  ...SCHEDULE_SURFACES,
  ...MORE_SURFACES,
].map((surface) => (RERUN3.includes(surface.name) ? rounds(surface, ["3"]) : surface)).concat(ROUND3_SURFACES)
  // Sweep 4 runs its own surfaces, and earlier ones named in RERUN4 (their insides grew since).
  .map((surface) => (RERUN4.includes(surface.name) ? rounds(surface, ["4"]) : surface)).concat(ROUND4_SURFACES)
  // Sweep 5: the modify tools end to end and an added view's menu.
  .concat(ROUND5_SURFACES)
  // Sweep 6: Fillet and Chamfer on a Polyline's own corner, and Align by AL.
  .concat(ROUND6_SURFACES)
  // Sweep 7: the right rail's new doors (Project window, More, dock Tool sets, list windows).
  .concat(RAIL_SURFACES)
  // Sweep 6, round 8: Hatch v2, snap and polar tracking, a Layer row's More menu, a schedule's Print menu.
  .concat(ROUND8_SURFACES)
  // Sweep 7, round 9: the Calibrate line, Issue's file name, History names, a taken Layer name,
  // the damaged-job banner and the Libraries tab with its placing bar (2026-10-14).
  .concat(ROUND9_SURFACES);
