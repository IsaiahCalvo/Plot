// Control sweep 5: the modify tools used end to end on a drawing (sweep 4
// only checked each one armed), the keys around them, and an added view's
// new right-click menu.
import { KEY_CHECKS, MODIFY_CHECKS } from "./control-sweep-r5-tools.mjs";
import { VIEW_MENU_CHECKS } from "./control-sweep-r5-view.mjs";

export const ROUND5_SURFACES = [
  { name: "Modify tools, used on a drawing", where: "desk", round: 5, checks: MODIFY_CHECKS },
  { name: "Modify keys: undo, redo, Esc, Space", where: "desk", round: 5, checks: KEY_CHECKS },
  { name: "An added view's right-click menu", where: "desk", round: 5, checks: VIEW_MENU_CHECKS },
];
