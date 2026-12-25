import { inspectTabular, readTabularRows } from "../document/csv-import.ts";
import { normalizePlanImage } from "../document/image-normalize.ts";
import type { FileRoute } from "../shell/file-import.ts";
import { isDwgFile, isDxfFile } from "../document/dxf-tags.ts";
import { openDxfPlan } from "./dxf-plan.ts";
import { inspectUnderlayFile } from "./underlay-source.ts";

/**
 * Reads a file the way placing it will, and throws the same plain reason when Plot can't (#896). Home runs it before
 * it makes a document, so a damaged DWG, picture, Visio or Excel file leaves no blank document behind, as a PDF doesn't.
 */
export async function readImportFile(file: File, route: FileRoute): Promise<void> {
  if (route === "image") {
    const picture = await normalizePlanImage(file);
    if (picture.type !== "image/svg+xml") await inspectUnderlayFile(picture);
  } else if (route === "plan") {
    if (isDxfFile(file) || isDwgFile(file)) await openDxfPlan(file);
    else await inspectUnderlayFile(file);
  } else if (route === "table") {
    inspectTabular(await readTabularRows(file.name, new Uint8Array(await file.arrayBuffer())));
  } else if (route === "visio-plan") {
    const { readVisio } = await import("../document/visio-read.ts");
    if (!readVisio(new Uint8Array(await file.arrayBuffer()), file.name).pages.length) throw new Error("The Visio drawing has no pages.");
  }
}
