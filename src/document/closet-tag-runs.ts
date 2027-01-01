import { closetSpotsOf, closetTagPoint, type Closet } from "./links/types.ts";
import { onGlyph } from "./pathways.ts";
import type { Sheet } from "./sheet.ts";

type Host = { readonly closets?: readonly Closet[]; readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

/**
 * A home run's closet end follows the closet's tag, as it follows a panel (`followMovedDevices`). The tag
 * marks where the closet is, so moving it left every cable ending in the wrong room (KAL-972). A callout's
 * leader holds the spot, so moving only its words moves no cable. A run the same step already changed (it
 * moved with the pick, or he reshaped it) is left as is. The same Sheets come back when nothing changed.
 */
export function followMovedClosetTags<S extends Sheet>(sheets: readonly S[], before: Host, closets: readonly Closet[]): S[] | null {
  let changed = false;
  const next = sheets.map((sheet) => {
    if (!sheet.pathways?.some((run) => run.kind === "homeRun")) return sheet;
    const was = sheetOf(before, sheet.id);
    if (!was || was.shapes === sheet.shapes) return sheet;
    const tags = closets.flatMap((closet) => {
      const now = tagOn(closet, sheet);
      const old = tagOn(before.closets?.find((item) => item.id === closet.id), was);
      if (!now || !old || now.shape === old.shape) return [];
      const dxIn = now.at.xIn - old.at.xIn;
      const dyIn = now.at.yIn - old.at.yIn;
      return dxIn || dyIn ? [{ from: old.box, dxIn, dyIn }] : [];
    });
    if (tags.length === 0) return sheet;
    let touched = false;
    const pathways = sheet.pathways.map((run) => {
      if (run.kind !== "homeRun" || !was.pathways?.includes(run)) return run;
      const end = run.points.at(-1)!;
      const tag = tags.find((item) => onGlyph(end, item.from));
      if (!tag) return run;
      touched = true;
      return { ...run, points: [...run.points.slice(0, -1), { xIn: end.xIn + tag.dxIn, yIn: end.yIn + tag.dyIn }] };
    });
    if (!touched) return sheet;
    changed = true;
    return { ...sheet, pathways };
  });
  return changed ? next : null;
}

function sheetOf(host: Host, sheetId: string): Sheet | undefined {
  for (const section of host.sections) {
    const sheet = section.sheets.find((item) => item.id === sheetId);
    if (sheet) return sheet;
  }
  return undefined;
}

/** The closet's tag on this Sheet: its shape, the spot it marks, and the box a run may end on. */
function tagOn(closet: Closet | undefined, sheet: Sheet) {
  const spot = closet && closetSpotsOf(closet).find((item) => item.sheetId === sheet.id);
  const shape = spot && sheet.shapes.find((item) => item.id === spot.shapeId);
  const at = closetTagPoint(shape);
  if (!shape || !at) return null;
  const geom = shape.geom;
  const box = geom.kind === "text" ? { xIn: geom.origin.xIn, yIn: geom.origin.yIn, widthIn: geom.widthIn, heightIn: geom.heightIn } : { ...at, widthIn: 0, heightIn: 0 };
  return { shape, at, box };
}
