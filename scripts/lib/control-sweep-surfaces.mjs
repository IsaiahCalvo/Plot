// Every surface the control sweep walks. `setup` runs on a fresh Sample
// School (Sheet B01 open); `root` is where its controls live. `deskShows`
// means a pick there must change the desk, not just the saved job.
import { SELECTION_SURFACES, TOOL_SURFACES } from "./control-sweep-select.mjs";
import { MENU_SURFACES } from "./control-sweep-menus.mjs";

const LEFT_PANELS = ["sheets", "layers", "stencil", "schedules", "typicals", "closets", "links", "notes", "markups", "history"];

export const openLeft = async (page, panel) => {
  await page.click(`[data-left-panel="${panel}"]`);
  await page.waitForTimeout(400);
};

export const SURFACES = [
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
