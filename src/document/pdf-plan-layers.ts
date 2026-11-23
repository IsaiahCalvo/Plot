import { PDFArray, PDFDict, PDFName, PDFRef, type PDFDocument } from "pdf-lib";
import { groupPlanLayers, type PdfLayerGroup, type PlanLayer } from "./plan-layers.ts";
import { layerName, layersUnder, refsAt } from "./print-underlay-pdf.ts";

/**
 * Plan layers read and set with pdf-lib, for the command line and the issued
 * set (plan-layers.ts). The desk reads the same groups with pdf.js
 * (sheet/plan-layers-pdfjs.ts), off the main thread.
 */

/** The file's optional content and its default view, or null for a file with no layers. */
function contentOf(doc: PDFDocument): { props: PDFDict; view: PDFDict | undefined } | null {
  const props = doc.catalog.lookupMaybe(PDFName.of("OCProperties"), PDFDict);
  return props ? { props, view: props.lookupMaybe(PDFName.of("D"), PDFDict) } : null;
}

/** Every group in the file, in the reader's order, with how the default view starts it. */
function groupsOf(doc: PDFDocument): PdfLayerGroup[] {
  const content = contentOf(doc);
  if (!content) return [];
  const { props, view } = content;
  const key = (ref: PDFRef): string => ref.toString();
  const baseOff = view?.lookupMaybe(PDFName.of("BaseState"), PDFName)?.asString() === "/OFF";
  const on = new Set((view ? refsAt(view, "ON") : []).map(key));
  const off = new Set((view ? refsAt(view, "OFF") : []).map(key));
  return refsAt(props, "OCGs").map((ref) => ({
    id: key(ref),
    name: layerName(doc.context.lookupMaybe(ref, PDFDict)),
    on: baseOff ? on.has(key(ref)) : !off.has(key(ref)),
  }));
}

/** The plan's layers on one page (0-based): one per name its drawing uses, in the file's order. */
export function pdfPlanLayers(doc: PDFDocument, pageIndex: number): PlanLayer[] {
  const groups = groupsOf(doc);
  if (groups.length === 0) return [];
  const page = doc.getPages()[pageIndex];
  if (!page) return [];
  const used = new Set(layersUnder(doc, page.ref).keys());
  // A page whose resources sit on its parent names none of its own: list them all rather than none.
  return groupPlanLayers(groups, used.size > 0 ? used : undefined);
}

/**
 * Starts every group bearing one of these names off in the file's default view, as a reader and pdf.js
 * honor it. Names the file does not have are left alone.
 */
export function turnPdfLayersOff(doc: PDFDocument, names: readonly string[]): void {
  if (names.length === 0) return;
  const content = contentOf(doc);
  if (!content) return;
  const wanted = new Set(names);
  const refs = refsAt(content.props, "OCGs").filter((ref) => wanted.has(layerName(doc.context.lookupMaybe(ref, PDFDict)) ?? ""));
  if (refs.length === 0) return;
  const context = doc.context;
  const view = content.view ?? context.obj({});
  content.props.set(PDFName.of("D"), view);
  const off = view.lookupMaybe(PDFName.of("OFF"), PDFArray) ?? context.obj([]);
  view.set(PDFName.of("OFF"), off);
  const offed = new Set(off.asArray().map((item) => item.toString()));
  for (const ref of refs) if (!offed.has(ref.toString())) off.push(ref);
  // A view that starts every group off lists the ones on: take these out of it.
  const onList = view.lookupMaybe(PDFName.of("ON"), PDFArray);
  if (onList) {
    const gone = new Set(refs.map((ref) => ref.toString()));
    view.set(PDFName.of("ON"), context.obj(onList.asArray().filter((item) => !gone.has(item.toString()))));
  }
}
