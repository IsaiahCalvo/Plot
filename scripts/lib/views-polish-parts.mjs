// The parts of scripts/views-polish-look.mjs. Each takes the kit and walks one polish item.
import { pressPart } from "./views-polish-press.mjs";
import { viewsPart } from "./views-polish-views.mjs";
import { dockPart } from "./views-polish-dock.mjs";
import { setPart } from "./views-polish-set.mjs";

export const parts = {
  press: pressPart,
  views: viewsPart,
  dock: dockPart,
  set: setPart,
};
