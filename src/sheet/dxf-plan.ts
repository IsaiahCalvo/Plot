import { DXF_MAX_PIECES } from "../document/dxf-tags.ts";
import type { DxfPdf } from "../document/dxf-to-pdf.ts";

/**
 * A DXF picked or dropped as a floor plan becomes a PDF of the same name, and
 * Place floor plan takes it from there as it takes an architect's PDF.
 */

/** What Plot says after it places a DXF: the units it read, and anything it left out. */
export function dxfPlacedNote(fileName: string, made: Pick<DxfPdf, "units" | "capped" | "farOff">): string {
  const { units } = made;
  const read = units.guessed
    ? `${fileName} does not say its units, so Plot read it in ${units.name}. If the plan's size looks wrong, set the scale off two points.`
    : units.fromDimensions
      ? `Plot read ${fileName} in ${units.name}, as its dimensions show.`
      : `Plot read ${fileName} in ${units.name}.`;
  const words: string[] = [read];
  if (made.capped) words.push(`It drew the first ${DXF_MAX_PIECES.toLocaleString("en-US")} lines and left the rest out.`);
  if (made.farOff > 0) words.push(`It left out ${made.farOff} ${made.farOff === 1 ? "shape" : "shapes"} far off the plan.`);
  return words.join(" ");
}

/** The DXF as a one-page PDF file named like the DXF, and the note to show once it is placed. */
export async function openDxfPlan(file: File): Promise<{ file: File; note: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // The reader and pdf-lib load only when someone opens a DXF.
  const { dxfToPdf } = await import("../document/dxf-to-pdf.ts");
  const made = await dxfToPdf(bytes, file.name);
  const pdf = new File([made.bytes.slice().buffer], file.name, { type: "application/pdf", lastModified: file.lastModified });
  return { file: pdf, note: dxfPlacedNote(file.name, made) };
}
