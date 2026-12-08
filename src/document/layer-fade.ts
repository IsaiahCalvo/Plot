import { cleanLayerOpacity, LAYER_PLAN_FURNITURE, LAYER_PLAN_MARKS, LAYER_SCHEDULE_TABLE, LAYER_TAGS, LAYER_VIEWS, statusLayerOf, type Layer } from "./layers.ts";

/**
 * Layer opacity (Rayon Jul '26): each Layer can be faded, and everything on it draws that faded, on the desk
 * and in print. A Device answers to two Layers, its Category's and its status Layer (Existing, Demolition…),
 * so both fades multiply, as both hides do; its tag also answers to Tags.
 */
export type LayerFades = ReadonlyMap<string, number>;

const NONE: LayerFades = new Map();

/** The faded Layers by id; a fully shown Layer is not in it. */
export function layerFades(layers: readonly Layer[] | undefined): LayerFades {
  const faded = (layers ?? []).filter((layer) => cleanLayerOpacity(layer.opacity) < 1);
  return faded.length === 0 ? NONE : new Map(faded.map((layer) => [layer.id, cleanLayerOpacity(layer.opacity)]));
}

export function fadeOf(fades: LayerFades, layerId: string | null | undefined): number {
  return layerId ? (fades.get(layerId) ?? 1) : 1;
}

/**
 * Layers whose look the opacity can't reach: Plan marks are baked into the plan's own picture, and the arrow and
 * scale, a placed schedule and the enlarged views' frames are drawn whole. Their row menu offers no slider.
 */
const UNFADED: ReadonlySet<string> = new Set([LAYER_PLAN_MARKS, LAYER_PLAN_FURNITURE, LAYER_SCHEDULE_TABLE, LAYER_VIEWS]);

export function fadesLayer(layerId: string): boolean {
  return !UNFADED.has(layerId);
}

type FadedDevice = { readonly layerId: string; readonly status?: string };

/** A Device's symbol: its Category's Layer times its status Layer. */
export function deviceFade(fades: LayerFades, device: FadedDevice): number {
  return fadeOf(fades, device.layerId) * fadeOf(fades, statusLayerOf(device));
}

/** A Device's tag: the Device's own fade times the Tags Layer's. */
export function tagFade(fades: LayerFades, device: FadedDevice): number {
  return deviceFade(fades, device) * fadeOf(fades, LAYER_TAGS);
}

/**
 * The fades the desk paints with. The painters each take a Sheet, not the Project, so the desk sets this
 * from the Project's Layers at the top of every paint (desk.ts renderPaperHtml); a drag frame's quick
 * repaint reads the same. Print never reads it: the PDF page carries its own (pdf-write.ts).
 */
let desk: LayerFades = NONE;

export function setDeskLayerFades(layers: readonly Layer[] | undefined): void {
  desk = layerFades(layers);
}

export function deskFades(): LayerFades {
  return desk;
}

export function deskFade(layerId: string | null | undefined): number {
  return fadeOf(desk, layerId);
}

/** An SVG `opacity` attribute for a fade, or nothing when fully shown. */
export function fadeAttr(fade: number): string {
  return fade < 1 ? ` opacity="${round(fade)}"` : "";
}

/** A CSS `opacity:` declaration for a fade (with its own `;` in front), or nothing when fully shown. */
export function fadeCss(fade: number): string {
  return fade < 1 ? `;opacity:${round(fade)}` : "";
}

/** One mark wrapped in a faded group, or the mark as it was. */
export function fadedSvg(svg: string, fade: number): string {
  return fade < 1 && svg ? `<g${fadeAttr(fade)}>${svg}</g>` : svg;
}

function round(fade: number): number {
  return Math.round(Math.max(0, fade) * 1000) / 1000;
}

/**
 * The fades one view draws with (Rayon's view overrides): the Layers' own fades, with each Layer the view
 * sets taking its view value instead. A Layer the view sets to 100% shows whole there, faded or not elsewhere.
 */
export function viewFades(base: LayerFades, overrides: Readonly<Record<string, number>> | undefined): LayerFades {
  const ids = overrides ? Object.keys(overrides) : [];
  if (ids.length === 0) return base;
  const merged = new Map(base);
  for (const id of ids) {
    const value = Math.round(Math.min(1, Math.max(0, overrides![id]!)) * 100) / 100;
    if (value < 1) merged.set(id, value);
    else merged.delete(id);
  }
  return merged.size === 0 ? NONE : merged;
}

/**
 * Paint with another set of desk fades for the length of `paint` (one view's own), then put the
 * desk's back. The painters read the desk's fades as they draw, so a view's still picture is drawn inside this.
 */
export function withDeskFades<T>(fades: LayerFades, paint: () => T): T {
  const was = desk;
  desk = fades;
  try {
    return paint();
  } finally {
    desk = was;
  }
}
