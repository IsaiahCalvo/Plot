import type { CableType } from "../cable-types.ts";
import type { Geometry } from "./riser-bands.ts";
import { RISER_SMALL_PT, text, type RiserItem } from "./riser-items.ts";

/**
 * The cable codes a riser Sheet uses, spelled out at its top: the same rows
 * the Legend's Cable Types table prints, so a code on a branch reads without
 * turning back to the Legend.
 */

const ROWS = 4;
const ROW_IN = 0.19;

export function legendItems(cableTypeIds: ReadonlySet<string>, cableTypes: readonly CableType[], g: Geometry): RiserItem[] {
  const used = cableTypes.filter((type) => cableTypeIds.has(type.id));
  if (used.length === 0) return [];
  const left = g.slotX[0];
  const width = g.slotX[2] + g.boxW - left;
  const columns = 2;
  const colW = width / columns;
  const out: RiserItem[] = [text(left, 0.32, "Cable types on this sheet", { bold: true })];
  const shown = used.slice(0, ROWS * columns);
  shown.forEach((type, index) => {
    const col = Math.floor(index / ROWS);
    const row = index % ROWS;
    const x = left + col * colW;
    const y = 0.56 + row * ROW_IN;
    out.push(text(x, y, type.code, { size: RISER_SMALL_PT, bold: true }));
    out.push(text(x + 0.45, y, `${type.application}, ${type.description}`, { size: RISER_SMALL_PT }));
  });
  if (used.length > shown.length) {
    out.push(text(left + width, 0.32, `${used.length - shown.length} more on the Legend`, { size: RISER_SMALL_PT, anchor: "end" }));
  }
  return out;
}
