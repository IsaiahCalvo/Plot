import { ADA, adaProblem, resolveHeights } from "./heights.ts";
import type { TypicalSpec } from "./types.ts";

/**
 * Mounting-height rules for camera typicals (docs/reference/products/ada-and-heights.md):
 *  - 2010 ADA 307.4: 80 in clear headroom, so a camera's lowest point stays at 80 in AFF or higher;
 *  - 307.2: on a wall, a part deeper than 4 in keeps its bottom over 80 in (heights.ts adaProblem);
 *  - a camera on a wall stays below the finished ceiling.
 * Returns every broken rule in words; an empty list means the heights are legal.
 */
export function cameraHeightProblems(spec: TypicalSpec): string[] {
  const { aff, conflicts } = resolveHeights(spec);
  const out = conflicts.map((c) => c.reason);
  for (const p of spec.parts) {
    if (p.kind !== "camera" && p.kind !== "illuminator" && p.kind !== "sensorUnit") continue;
    const y = aff[p.id];
    if (y === undefined) continue;
    const lo = y - p.size.h / 2;
    const hi = y + p.size.h / 2;
    if (lo < ADA.protrusionHighIn) out.push(`${p.label} bottom at ${lo.toFixed(1)}" AFF is under the 80" headroom (ADA 307.4)`);
    if (hi > spec.context.ceilingIn + 1e-9 && p.mount.ref === "floor") out.push(`${p.label} top at ${hi.toFixed(1)}" AFF is above the ceiling`);
    const ada = adaProblem(p, y);
    if (ada) out.push(ada);
  }
  return out;
}
