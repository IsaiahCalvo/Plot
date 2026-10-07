// Control sweep 6: SWEEP-5's leftovers end to end (Fillet and Chamfer on a
// Polyline's own corner, Align by its typed name). Run alone as --round 6; the
// full sweep (no --round) runs it too, last, so earlier parts keep their surfaces.
import { modifyChecks } from "./control-sweep-r5-tools.mjs";
import { ROUND6_MODIFY } from "./control-sweep-r6-corners.mjs";

export const ROUND6_SURFACES = [
  { name: "Polyline corners and Align, used on a drawing", where: "desk", round: 6, checks: modifyChecks(ROUND6_MODIFY) },
];
