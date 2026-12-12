import { decodeUnderlayBytes, type Underlay, type UnderlaySource } from "../document/underlay.ts";
import { groupPlanLayers, planLayersOff, type PdfLayerGroup, type PlanLayer } from "../document/plan-layers.ts";

/**
 * Plan layers on the desk (plan-layers.ts), through pdf.js: the list the Page
 * panel shows, and the optional content config every draw of the plan passes
 * to `page.render`, so a layer he switched off draws nowhere.
 */

/** The bits of a pdf.js document this needs, so the snap reader and tests can hand in their own. */
export type LayeredPdf = {
  getOptionalContentConfig(): Promise<OcConfig>;
};
export type OcConfig = Iterable<[string, { readonly name: string | null; readonly visible: boolean }]> & {
  setVisibility(id: string, visible: boolean): void;
  isVisible(group: unknown): boolean;
};

/**
 * The plan's optional content with his layers off, for `page.render({ optionalContentConfigPromise })`.
 * Null when he switched none off, so the plan draws as the file starts it.
 */
export async function planLayersConfig(pdf: LayeredPdf, underlay: Pick<Underlay, "layersOff">): Promise<OcConfig | null> {
  const off = planLayersOff(underlay);
  if (off.length === 0) return null;
  const config = await pdf.getOptionalContentConfig();
  hideNamed(config, off);
  return config;
}

/** Every group bearing one of `names` off in this config. */
export function hideNamed(config: OcConfig, names: readonly string[]): number {
  const wanted = new Set(names);
  let hidden = 0;
  for (const [id, group] of config) {
    if (group.name !== null && wanted.has(group.name)) {
      config.setVisibility(id, false);
      hidden += 1;
    }
  }
  return hidden;
}

/** What `page.render` takes for the plan's layers: nothing at all when none are off. */
export async function planLayersRender(pdf: LayeredPdf, underlay: Pick<Underlay, "layersOff">): Promise<{ optionalContentConfigPromise?: Promise<never> }> {
  const config = await planLayersConfig(pdf, underlay);
  // pdf.js types the promise as its own class; ours has the shape it reads.
  return config ? { optionalContentConfigPromise: Promise.resolve(config) as unknown as Promise<never> } : {};
}

/** The group ids a page's drawing names, from its operator list's marked content (`/OC /L0 BDC`). */
export function usedGroupIds(list: { readonly fnArray: ArrayLike<number>; readonly argsArray: ArrayLike<unknown> }, beginProps: number): Set<string> {
  const used = new Set<string>();
  for (let i = 0; i < list.fnArray.length; i += 1) {
    if (list.fnArray[i] !== beginProps) continue;
    const args = list.argsArray[i] as unknown[] | null;
    if (args?.[0] !== "OC") continue;
    const group = args[1] as { id?: string; ids?: readonly string[] } | null;
    if (group?.id) used.add(group.id);
    for (const id of group?.ids ?? []) used.add(id);
  }
  return used;
}

type Read = { layers: PlanLayer[] | null; ready: boolean };
const read = new Map<string, Read>();
const KEEP = 8;

function keyOf(source: UnderlaySource): string {
  const b64 = source.bytesBase64;
  return `${source.page}|${b64.length}|${b64.slice(0, 48)}|${b64.slice(-48)}`;
}

async function readLayers(source: UnderlaySource): Promise<PlanLayer[]> {
  const { pdfjs } = await import("./pdfjs.ts");
  const pdf = await pdfjs.getDocument({ data: decodeUnderlayBytes(source.bytesBase64), disableAutoFetch: true, disableStream: true, isEvalSupported: false }).promise;
  try {
    const config = await pdf.getOptionalContentConfig();
    const groups: PdfLayerGroup[] = [...config].map(([id, group]) => ({ id, name: group.name, on: group.visible }));
    if (groups.length === 0) return [];
    // A one-page file's layers are all this page's; a set's are shared by every sheet, so ask the page which it draws.
    if (pdf.numPages <= 1) return groupPlanLayers(groups);
    const page = await pdf.getPage(Math.min(Math.max(1, source.page), pdf.numPages));
    // A page that draws in no group has no layers, though the set's other pages do (Bellmawr's cover plan).
    return groupPlanLayers(groups, usedGroupIds(await page.getOperatorList(), pdfjs.OPS.beginMarkedContentProps));
  } finally {
    await pdf.destroy();
  }
}

/**
 * The plan's layers if read, else null and a read starts in the background; `done` runs once it lands.
 * An empty list is a plan with no layers (a scan, a PDF drawn flat).
 */
export function planLayersOf(underlay: Underlay | null | undefined, done?: () => void): PlanLayer[] | null {
  if (!underlay || underlay.source.kind !== "pdf") return [];
  const key = keyOf(underlay.source);
  const have = read.get(key);
  if (have) return have.ready ? (have.layers ?? []) : null;
  const entry: Read = { layers: null, ready: false };
  read.set(key, entry);
  while (read.size > KEEP) read.delete(read.keys().next().value!);
  readLayers(underlay.source)
    .then((layers) => {
      entry.layers = layers;
    })
    .catch(() => {
      entry.layers = [];
    })
    .finally(() => {
      entry.ready = true;
      done?.();
    });
  return null;
}
