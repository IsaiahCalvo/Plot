import { isLayerHidden } from "./layers.ts";
import { planTextBoxes, type PlanPageView, type PlanTextBox, type PlanTextItem } from "./plan-text.ts";
import type { Sheet } from "./sheet.ts";
import { decodeUnderlayBytes, type Underlay } from "./underlay.ts";

/**
 * Reads a PDF Underlay's text layer once per file and page, for the Zone tags
 * (plan-text.ts). The desk and the issued PDF read the same runs, so a tag
 * lands in the same spot on screen and on paper.
 *
 * pdf.js comes from whoever runs this: the browser hands in its worker-backed
 * copy (`usePdfjs`, main.ts); Node (the local API issuing a set, and tests)
 * loads the legacy build, which needs no worker.
 */

type PdfPage = {
  getViewport(options: { scale: number }): PlanPageView;
  getTextContent(): Promise<{ items: readonly unknown[] }>;
};
type PdfFile = { numPages: number; getPage(index: number): Promise<PdfPage>; destroy(): Promise<void> };
export type PdfjsLike = { getDocument(options: Record<string, unknown>): { promise: Promise<PdfFile> } };

const NODE_PDFJS = "pdfjs-dist/legacy/build/pdf.mjs";
let loadPdfjs: () => Promise<PdfjsLike> = async () => (await import(/* @vite-ignore */ NODE_PDFJS)) as PdfjsLike;

export function usePdfjs(load: () => Promise<PdfjsLike>): void {
  loadPdfjs = load;
}

type PageText = { readonly items: readonly PlanTextItem[]; readonly view: PlanPageView };

const pages = new Map<string, Promise<PageText | null>>();
const settled = new Map<string, PageText | null>();
const listeners = new Set<() => void>();

function sourceKey(underlay: Underlay): string {
  const bytes = underlay.source.bytesBase64;
  return `${underlay.source.fileName}:${underlay.source.page}:${bytes.length}:${bytes.slice(0, 48)}:${bytes.slice(-48)}`;
}

function isTextItem(value: unknown): value is PlanTextItem {
  const item = value as PlanTextItem;
  return typeof item?.str === "string" && Array.isArray(item.transform) && typeof item.width === "number";
}

async function readPage(underlay: Underlay): Promise<PageText | null> {
  const pdfjs = await loadPdfjs();
  const data = decodeUnderlayBytes(underlay.source.bytesBase64);
  const pdf = await pdfjs.getDocument({ data, disableAutoFetch: true, disableStream: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  try {
    const page = await pdf.getPage(Math.min(Math.max(underlay.source.page, 1), pdf.numPages));
    const view = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const fixed = { width: view.width, height: view.height, convertToViewportPoint: view.convertToViewportPoint.bind(view) };
    return { items: content.items.filter(isTextItem), view: fixed };
  } finally {
    await pdf.destroy();
  }
}

function pageOf(underlay: Underlay): Promise<PageText | null> {
  const key = sourceKey(underlay);
  let found = pages.get(key);
  if (!found) {
    found = readPage(underlay).catch(() => null);
    pages.set(key, found);
    void found.then((page) => {
      settled.set(key, page);
      for (const listener of listeners) listener();
    });
  }
  return found;
}

/** The Underlay whose words a Zone tag avoids: a visible PDF on a plan Sheet. */
function textUnderlay(sheet: Sheet): Underlay | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "pdf" || isLayerHidden(sheet.layerStates, underlay.layerId)) return null;
  return underlay;
}

/** One box list per page and placement, so a paint that asks twice gets the same array (wall-scene.ts memoizes on it). */
const boxesByPlace = new WeakMap<PageText, Map<string, PlanTextBox[]>>();

function boxesFor(page: PageText, underlay: Underlay): PlanTextBox[] {
  const p = underlay.placement;
  const key = `${p.xIn},${p.yIn},${p.widthIn},${p.heightIn}`;
  let byPlace = boxesByPlace.get(page);
  if (!byPlace) {
    byPlace = new Map();
    boxesByPlace.set(page, byPlace);
  }
  let boxes = byPlace.get(key);
  if (!boxes) {
    boxes = planTextBoxes(page.items, page.view, p);
    if (byPlace.size > 8) byPlace.clear();
    byPlace.set(key, boxes);
  }
  return boxes;
}

/** The words on a Sheet's plan, read once; empty when it has none or they cannot be read. */
export async function loadPlanText(sheet: Sheet): Promise<PlanTextBox[]> {
  const underlay = textUnderlay(sheet);
  if (!underlay) return [];
  const page = await pageOf(underlay);
  return page ? boxesFor(page, underlay) : [];
}

/**
 * The words on a Sheet's plan if they are already read, for a paint that
 * cannot wait. The first ask starts the read, and `onPlanTextRead` fires
 * when it lands so the desk paints again.
 */
export function planTextNow(sheet: Sheet): PlanTextBox[] | undefined {
  const underlay = textUnderlay(sheet);
  if (!underlay) return undefined;
  const key = sourceKey(underlay);
  if (!settled.has(key)) {
    void pageOf(underlay);
    return undefined;
  }
  const page = settled.get(key);
  return page ? boxesFor(page, underlay) : undefined;
}

/** True while a Sheet's plan words are still being read: its tags may yet move off them. */
export function planTextPending(sheet: Sheet): boolean {
  const underlay = textUnderlay(sheet);
  return Boolean(underlay) && !settled.has(sourceKey(underlay!));
}

export function onPlanTextRead(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
