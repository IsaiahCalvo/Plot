import { PDFArray, PDFDict, PDFName, PDFObjectCopier, PDFPage, PDFPageLeaf, PDFRef, type PDFDocument } from "pdf-lib";
import { groupPlanLayers, type PdfLayerGroup, type PlanLayer } from "./plan-layers.ts";
import { keepOwnParts, withoutLinksAway } from "./pdf-page-own.ts";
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
  // layersUnder reads resources the page takes from its parent, so a page naming none draws in none.
  return groupPlanLayers(groups, new Set(layersUnder(doc, page.ref).keys()));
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

/**
 * One page of a set copied into `to` with its own layers: pdf-lib's copyPages
 * brings the groups the drawing names but not the file's list of them, so the
 * copy lost every layer and a reader drew them all (LANL's 21-page warehouse
 * set, 2026-11-23). The copy lists only the groups its page uses, each starting
 * as the set started it. The caller adds the page.
 */
export function copyPageKeepingLayers(from: PDFDocument, to: PDFDocument, index: number): PDFPage {
  const copier = PDFObjectCopier.for(from.context, to.context);
  const source = from.getPage(index);
  keepOwnParts(from, source);
  const node = withoutLinksAway(from, source, () => copier.copy(source.node) as PDFPageLeaf);
  const page = PDFPage.of(node, to.context.register(node), to);
  const used = new Set(layersUnder(from, source.ref).keys());
  const groups = groupsOf(from).filter((group) => used.has(group.id));
  if (groups.length === 0) return page;
  const refs = new Map(refsAt(contentOf(from)!.props, "OCGs").map((ref) => [ref.toString(), ref]));
  // The same copier hands back the ref the page's drawing already points at.
  const copied = groups.map((group) => ({ ref: copier.copy(refs.get(group.id)!) as PDFRef, on: group.on }));
  const all = copied.map((group) => group.ref);
  const off = copied.filter((group) => !group.on).map((group) => group.ref);
  to.catalog.set(PDFName.of("OCProperties"), to.context.obj({ OCGs: all, D: { Order: all, OFF: off } }));
  return page;
}
