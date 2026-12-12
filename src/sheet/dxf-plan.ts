import { DXF_MAX_PIECES, looksLikeDwg } from "../document/dxf-tags.ts";
import type { DxfPdf } from "../document/dxf-to-pdf.ts";

/**
 * A DXF or DWG picked or dropped as a floor plan becomes a PDF of the same name, and
 * Place floor plan takes it from there as it takes an architect's PDF. A DWG is read
 * into a DXF first (document/dwg-read.ts).
 */

/** What Plot says after it places a DXF: the units it read, and anything it left out. */
export function dxfPlacedNote(fileName: string, made: Pick<DxfPdf, "units" | "capped" | "farOff">, skipped = 0): string {
  const { units } = made;
  const read = units.guessed
    ? `${fileName} does not say its units, so Plot read it in ${units.name}. If the plan's size looks wrong, set the scale off two points.`
    : units.fromDimensions
      ? `Plot read ${fileName} in ${units.name}, as its dimensions show.`
      : `Plot read ${fileName} in ${units.name}.`;
  const words: string[] = [read];
  if (made.capped) words.push(`It drew the first ${DXF_MAX_PIECES.toLocaleString("en-US")} lines and left the rest out.`);
  if (skipped > 0) words.push(`It could not read ${skipped} ${skipped === 1 ? "part" : "parts"} of the drawing and left ${skipped === 1 ? "it" : "them"} out.`);
  if (made.farOff > 0) words.push(`It left out ${made.farOff} ${made.farOff === 1 ? "shape" : "shapes"} far off the plan.`);
  return words.join(" ");
}

/** The DXF or DWG as a one-page PDF file named like it, and the note to show once it is placed. */
export async function openDxfPlan(file: File): Promise<{ file: File; note: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // The readers and pdf-lib load only when someone opens a DXF or DWG; a DWG named .dxf is still a DWG.
  const { dxfToPdf } = await import("../document/dxf-to-pdf.ts");
  if (!looksLikeDwg(bytes)) {
    const made = await dxfToPdf(bytes, file.name);
    return { file: asPdf(made.bytes, file), note: dxfPlacedNote(file.name, made) };
  }
  const { dwgToDxf, dwgWords } = await import("../document/dwg-read.ts");
  const dwg = await dwgToDxf(bytes);
  const made = await dxfToPdf(dwg.dxf, file.name).catch((error: unknown) => {
    throw dwgWords(error);
  });
  return { file: asPdf(made.bytes, file), note: dxfPlacedNote(file.name, made, dwg.skipped) };
}

function asPdf(bytes: Uint8Array, file: File): File {
  return new File([bytes.slice().buffer], file.name, { type: "application/pdf", lastModified: file.lastModified });
}
