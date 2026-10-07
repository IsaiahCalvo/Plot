// Control sweep 6: SWEEP-5's leftovers end to end (Fillet and Chamfer on a
// Polyline's own corner, Align by its typed name), and what landed since the
// last full sweep (the color popover, a Layer's colors, Title block Expand,
// the Note: box, floors below grade). Run alone as --round 6; the full sweep
// (no --round) runs them too, last, so earlier parts keep their surfaces.
import { modifyChecks } from "./control-sweep-r5-tools.mjs";
import { ROUND6_MODIFY } from "./control-sweep-r6-corners.mjs";
import { R6_CHECKS, R6_POPOVERS } from "./control-sweep-r6-new.mjs";
import { R6_MORE_CHECKS } from "./control-sweep-r6-more.mjs";

export const ROUND6_SURFACES = [
  { name: "Polyline corners and Align, used on a drawing", where: "desk", round: 6, checks: modifyChecks(ROUND6_MODIFY) },
  ...R6_POPOVERS,
  { name: "Note box, moved and resized", where: "desk", round: 6, checks: R6_CHECKS },
  { name: "Title block Expand and floors below grade", where: "desk", round: 6, checks: R6_MORE_CHECKS },
];
