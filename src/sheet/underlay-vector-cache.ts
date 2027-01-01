import { planLayersConfig } from "./plan-layers-pdfjs.ts";
import { planLayersKey } from "../document/plan-layers.ts";
import { setPlanLineSource } from "../document/snap.ts";
import type { Sheet } from "../document/sheet.ts";
import { decodeUnderlayBytes, type Underlay, type UnderlaySource } from "../document/underlay.ts";
import { planVectorsFromOps, type PlanVectors } from "../document/underlay-vectors.ts";
import { pdfjs } from "./pdfjs.ts";

/**
 * The floor plan's lines for snapping (underlay-vectors.ts), read once per PDF page in the background the first
 * time a snap looks for them. Until a page is read the plan gives no snaps, so the first look after opening a
 * Page may miss; the next pointer move has them. A few pages stay read, so flipping between Pages costs nothing.
 */

type Entry = { vectors: PlanVectors | null; ready: boolean };
const KEEP = 6;
const read = new Map<string, Entry>();
const keys = new WeakMap<UnderlaySource, string>();

function keyOf(source: UnderlaySource): string {
  let key = keys.get(source);
  if (!key) {
    const bytes = source.bytesBase64;
    key = `${source.page}:${bytes.length}:${bytes.slice(0, 48)}:${bytes.slice(-48)}`;
    keys.set(source, key);
  }
  return key;
}

async function readPage(source: UnderlaySource, underlay: Pick<Underlay, "layersOff">): Promise<PlanVectors | null> {
  const pdf = await pdfjs.getDocument({ data: decodeUnderlayBytes(source.bytesBase64), disableAutoFetch: true, disableStream: true, isEvalSupported: false }).promise;
  try {
    const page = await pdf.getPage(Math.min(Math.max(1, source.page), pdf.numPages));
    const view = page.getViewport({ scale: 1 });
    const list = await page.getOperatorList();
    // Plan layers he switched off (and ones the file starts off) give no snaps.
    const config = (await planLayersConfig(pdf, underlay)) ?? (await pdf.getOptionalContentConfig());
    const layered = [...config].length > 0;
    return planVectorsFromOps(list, pdfjs.OPS, view.transform, { width: view.width, height: view.height }, layered ? (group) => config.isVisible(group as never) : undefined);
  } finally {
    await pdf.destroy();
  }
}

function warm(source: UnderlaySource, key: string, underlay: Pick<Underlay, "layersOff">): void {
  const entry: Entry = { vectors: null, ready: false };
  read.set(key, entry);
  while (read.size > KEEP) read.delete(read.keys().next().value!);
  readPage(source, underlay)
    .then((vectors) => {
      entry.vectors = vectors && vectors.count > 0 ? vectors : null;
    })
    .catch(() => {
      entry.vectors = null;
    })
    .finally(() => {
      entry.ready = true;
    });
}

/** Starts reading a PDF plan's lines if they are not read yet (the desk calls this when it paints the plan). */
export function warmPlanLines(underlay: Underlay | null): void {
  if (!underlay || underlay.source.kind !== "pdf") return;
  const key = keyOf(underlay.source) + planLayersKey(underlay);
  if (!read.has(key)) warm(underlay.source, key, underlay);
}

/** The page's lines if they are read; starts reading them if not. Null for a scan, or while reading. */
export function planLinesOf(sheet: Sheet): { vectors: PlanVectors; underlay: Underlay } | null {
  const underlay = sheet.viewport.underlay;
  if (!underlay || underlay.source.kind !== "pdf") return null;
  const entry = read.get(keyOf(underlay.source) + planLayersKey(underlay));
  if (!entry) {
    warmPlanLines(underlay);
    return null;
  }
  return entry.vectors ? { vectors: entry.vectors, underlay } : null;
}

/** Hands the reader to snap.ts; main.ts calls this once at start. */
export function installPlanLineSnap(): void {
  setPlanLineSource(planLinesOf);
}
