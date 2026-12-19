import { DEFAULT_TRAY_SIZE, pathwayFeet, planScaleOf, spacingOf } from "./pathways.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";

/**
 * The cable supports the job buys and hangs: J-hook routes (a hook every so many feet) and cable tray (by width). A
 * route another trade puts in (`pathway --by others`) is none of the job's. Worcester South Division drew J-hooks on B01
 * and 12 in. tray on B02, and neither reached the Bill of Materials or labor (blind test set 11 job 03, gap 6).
 */
export type SupportRoutes = {
  readonly jHooks: { readonly hooks: number; readonly feet: number; readonly pathways: readonly string[] };
  readonly tray: readonly { readonly size: string; readonly feet: number; readonly pathways: readonly string[] }[];
  /** Routes on a plan with no scale: they measure nothing. */
  readonly unmeasured: readonly string[];
};

export function supportRoutes(sheets: readonly Sheet[]): SupportRoutes {
  let hooks = 0;
  let hookFeet = 0;
  const hookRefs: string[] = [];
  const tray = new Map<string, { size: string; feet: number; pathways: string[] }>();
  const unmeasured: string[] = [];
  for (const sheet of sheets) {
    const scale = planScaleOf(sheet);
    (sheet.pathways ?? []).forEach((pathway, index) => {
      if ((pathway.kind !== "jHooks" && pathway.kind !== "tray") || pathway.byOthers || pathway.points.length < 2) return;
      const ref = `${drawingNumber(sheet.id)}/${index + 1}`;
      const feet = pathwayFeet(pathway.points, scale);
      if (feet === null) return void unmeasured.push(ref);
      if (pathway.kind === "jHooks") {
        // One hook at each spacing along the route, and one at its start (T-010 note: "J-hooks every 5 ft max").
        hooks += Math.ceil(feet / spacingOf(pathway)) + 1;
        hookFeet += feet;
        hookRefs.push(ref);
        return;
      }
      const size = (pathway.size ?? "").trim() || DEFAULT_TRAY_SIZE;
      const entry = tray.get(size) ?? { size, feet: 0, pathways: [] };
      entry.feet += feet;
      entry.pathways.push(ref);
      tray.set(size, entry);
    });
  }
  return {
    jHooks: { hooks, feet: Math.ceil(hookFeet - 1e-6), pathways: hookRefs },
    tray: [...tray.values()].map((entry) => ({ ...entry, feet: Math.ceil(entry.feet - 1e-6) })),
    unmeasured,
  };
}
