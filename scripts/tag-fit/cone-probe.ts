import { readdirSync } from "node:fs";
import { join } from "node:path";
import { readPlot } from "../../src/document/plot-store.ts";
import { allSheets, viewportBoxInches } from "../../src/document/sheet.ts";
import { deviceViewCone, planWalls, sheetPlanScale } from "../../src/document/view-cone-resolve.ts";

const root = process.env.PLOT_JOBS_ROOT!;
const only = process.argv[2];
for (const job of readdirSync(root)) {
  if (only && !job.includes(only)) continue;
  const plt = readdirSync(join(root, job)).find((f) => f.endsWith(".plt"));
  if (!plt) continue;
  const { document } = readPlot(join(root, job, plt));
  for (const sheet of allSheets(document)) {
    const cones = document.devices.flatMap((d) => { const c = deviceViewCone(document as never, sheet, d); return c ? [{ d, c }] : []; });
    if (!cones.length) continue;
    const view = viewportBoxInches(sheet);
    const rs = cones.map(({ d, c }) => Math.hypot(c.tip.xIn - (d.placement as never as { xIn: number }).xIn, c.tip.yIn - (d.placement as never as { yIn: number }).yIn));
    const u = sheet.viewport.underlay as never as Record<string, unknown> | undefined;
    console.log(job, sheet.id, "cones", cones.length, "walls", planWalls(sheet).length, "scale 1:", Math.round(1 / (sheetPlanScale(sheet) ?? 1)), "view", view.w.toFixed(1), view.h.toFixed(1), "r in", Math.min(...rs).toFixed(2), Math.max(...rs).toFixed(2), "ft", Math.round(Math.max(...cones.map((x) => x.c.reachM)) * 3.28), "typed", cones.filter((x) => x.d.view?.reachFt !== undefined).length, u ? Object.keys(u).join(",") : "");
  }
}
