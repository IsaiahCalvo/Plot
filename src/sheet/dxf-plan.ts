import { DXF_MAX_PIECES, DXF_NOT_DXF, isDwgFile, looksLikeDwg } from "../document/dxf-tags.ts";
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

const opened = new WeakMap<File, Promise<{ file: File; note: string }>>();

/**
 * The DXF or DWG as a one-page PDF file named like it, and the note to show once it is placed. Home reads the file
 * before it makes the document and then places it, so one picked file is converted once.
 */
export function openDxfPlan(file: File): Promise<{ file: File; note: string }> {
  const made = opened.get(file) ?? convert(file);
  opened.set(file, made);
  // A failure is not kept: the same file can work on the next try.
  made.catch(() => opened.delete(file));
  return made;
}

async function convert(file: File): Promise<{ file: File; note: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // The readers and pdf-lib load only when someone opens a DXF or DWG; a DWG named .dxf is still a DWG.
  const { dxfToPdf } = await import("../document/dxf-to-pdf.ts");
  if (!looksLikeDwg(bytes)) {
    const made = await dxfToPdf(bytes, file.name).catch(async (error: unknown) => {
      // He picked a .dwg that is neither: the words are about a DWG.
      if (isDwgFile(file) && error instanceof Error && error.message === DXF_NOT_DXF) throw new Error((await import("../document/dwg-read.ts")).DWG_DAMAGED);
      throw error;
    });
    return { file: asPdf(made.bytes, file), note: dxfPlacedNote(file.name, made) };
  }
  const { dwgToDxf, dwgWords } = await import("../document/dwg-read.ts");
  const dwg = await dwgToDxf(bytes);
  const made = await dxfToPdf(dwg.dxf, file.name).catch((error: unknown) => {
    throw dwgWords(error, dwg.skipped);
  });
  return { file: asPdf(made.bytes, file), note: dxfPlacedNote(file.name, made, dwg.skipped) };
}

function asPdf(bytes: Uint8Array, file: File): File {
  return new File([bytes.slice().buffer], file.name, { type: "application/pdf", lastModified: file.lastModified });
}
