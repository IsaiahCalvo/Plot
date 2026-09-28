import { placeTags, tagPxFor, type PaperTag } from "../sheet/device-tags.ts";
import { DEVICE_PLATE_PAD_IN, planNeedsCasing } from "./underlay-display.ts";
import { roundedBoxPath } from "./print-shapes.ts";
import { findBlock, placedDevicesOnSheet, type Device, type Stencil } from "./device.ts";
import { isLayerHidden } from "./layers.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { figureOperators } from "./print-figures.ts";
import { geometryForSnap, type SnapSegment } from "./snap.ts";
import { TAG_FONT, tagCharSpacingPt, tagWidthIn } from "./print-tag-font.ts";

/**
 * Printed sizes that the screen holds in screen pixels are read at 100%, the
 * zoom where one paper inch is 96 CSS px. That makes the print a fixed paper
 * size, whatever zoom he left the desk at.
 */
export const PRINT_PX_PER_IN = 96;

/** `.device-label` is 10 px type on a 12 px line, scaled to the tag size. */
const TAG_LINE_RATIO = 1.2;
export const TAG_COLOR = "#111111";
const TAG_HALO = "#ffffff";

/**
 * The tag's printed size: the screen's rule (40% of the glyph, held between 8
 * and 11 px) applied to the glyph's paper size at 100%. A 1.1 in camera tags
 * at 11 px = 8.25 pt; a 0.2 in glyph at 8 px = 6 pt.
 */
export function tagSizePt(glyphIn: number): number {
  return tagPxFor(glyphIn * PRINT_PX_PER_IN) * 0.75;
}

type Placed = Device & { placement: Extract<Device["placement"], { kind: "placed" }> };

export type PrintedTag = {
  readonly device: Placed;
  readonly xIn: number;
  readonly baselineIn: number;
  readonly sizePt: number;
  /** The tag's box and leader in paper inches from the Device's centre. */
  readonly box: { left: number; top: number; right: number; bottom: number };
  readonly leader?: { x1: number; y1: number; x2: number; y2: number };
};

/** Drawn lines tags keep off, in the Viewport's inches: every visible Shape's segments. */
export function tagObstacles(sheet: Sheet): SnapSegment[] {
  return geometryForSnap({ sheet, devices: [] }).segments;
}

/**
 * Where each tag prints: the screen's own side-picking (device-tags.ts), run in
 * paper inches instead of screen pixels, so neighbouring tags stand clear of
 * each other and of every glyph, as on the desk at 100%.
 */
export function printedTags(
  devices: readonly Placed[],
  originX: number,
  originY: number,
  obstacles: readonly SnapSegment[] = [],
): PrintedTag[] {
  const items = devices.map((device) => {
    const p = device.placement;
    const cx = originX + p.xIn;
    const cy = originY + p.yIn;
    const sizePt = tagSizePt(Math.min(p.widthIn, p.heightIn));
    const w = tagWidthIn(device.name, sizePt);
    const h = (sizePt / 72) * TAG_LINE_RATIO;
    const glyph = { left: cx - p.widthIn / 2, top: cy - p.heightIn / 2, right: cx + p.widthIn / 2, bottom: cy + p.heightIn / 2 };
    return { device, cx, cy, sizePt, w, h, glyph };
  });
  items.sort((a, b) => a.glyph.top - b.glyph.top || a.glyph.left - b.glyph.left);
  // The screen's 1-2 px gaps are in screen px; at 100% they are 1/96 in each,
  // which placeTags adds in its own units, so scale in and out of px.
  const px = PRINT_PX_PER_IN;
  const places = placeTags(
    items.map((item) => ({
      glyph: { left: item.glyph.left * px, top: item.glyph.top * px, right: item.glyph.right * px, bottom: item.glyph.bottom * px },
      w: item.w * px,
      h: item.h * px,
    })),
    obstacles.map((seg) => ({
      a: { x: (originX + seg.a.xIn) * px, y: (originY + seg.a.yIn) * px },
      b: { x: (originX + seg.b.xIn) * px, y: (originY + seg.b.yIn) * px },
    })),
    // The 2 px halo plus half a 1/8 in Wall.
    3 + 0.0625 * px,
  );
  return items.map((item, index) => {
    const place = places[index] ?? { dx: -item.w * px / 2, dy: (item.glyph.bottom - item.cy) * px + 1 };
    const sizeIn = item.sizePt / 72;
    const top = item.cy + place.dy / px;
    const left = place.dx / px;
    const leader = "leader" in place && place.leader
      ? { x1: place.leader.x1 / px, y1: place.leader.y1 / px, x2: place.leader.x2 / px, y2: place.leader.y2 / px }
      : undefined;
    return {
      device: item.device,
      xIn: item.cx + left,
      baselineIn: top + (item.h - sizeIn) / 2 + sizeIn * 0.8,
      sizePt: item.sizePt,
      box: { left, top: place.dy / px, right: left + item.w, bottom: place.dy / px + item.h },
      ...(leader ? { leader } : {}),
    };
  });
}

const tagCache = new WeakMap<Sheet, { devices: readonly Device[]; tags: Map<string, PaperTag> }>();

/**
 * The desk's tag layout: the same paper-inch answer the PDF prints, keyed by
 * Device id. Worked out once per change to the Sheet or the Devices, never per
 * zoom or selection, so a tag never jumps sides while he works.
 */
export function paperTagsFor(document: { devices: readonly Device[] }, sheet: Sheet): ReadonlyMap<string, PaperTag> {
  const cached = tagCache.get(sheet);
  if (cached && cached.devices === document.devices) {
    return cached.tags;
  }
  const devices = placedDevicesOnSheet(document.devices, sheet.id).filter(
    (device): device is Placed => device.placement.kind === "placed" && !isLayerHidden(sheet.layerStates, device.layerId),
  );
  const tags = new Map<string, PaperTag>();
  for (const tag of printedTags(devices, 0, 0, tagObstacles(sheet))) {
    tags.set(tag.device.id, { box: tag.box, ...(tag.leader ? { leader: tag.leader } : {}) });
  }
  tagCache.set(sheet, { devices: document.devices, tags });
  return tags;
}

/** Every placed Device on a visible layer: its Block figure, then its tag. */
export function drawDevices(page: PdfPageBuilder, document: { stencil: Stencil; devices: readonly Device[] }, sheet: Sheet): void {
  const view = viewportBoxInches(sheet);
  const devices = placedDevicesOnSheet(document.devices, sheet.id).filter(
    (device): device is Placed => device.placement.kind === "placed" && !isLayerHidden(sheet.layerStates, device.layerId),
  );
  if (planNeedsCasing(sheet)) {
    // `.device-layer.is-cased`: a white plate under each glyph over a Colour Underlay.
    page.fillRgb("#ffffff");
    for (const device of devices) {
      const p = device.placement;
      const pad = DEVICE_PLATE_PAD_IN;
      const box = { x: view.x + p.xIn - p.widthIn / 2 - pad, y: view.y + p.yIn - p.heightIn / 2 - pad, w: p.widthIn + pad * 2, h: p.heightIn + pad * 2 };
      roundedBoxPath(page, box, Math.min(box.w, box.h) * 0.22, "f");
    }
  }
  for (const device of devices) {
    const block = findBlock(document.stencil, device.blockId);
    const p = device.placement;
    if (block) {
      page.raw(figureOperators(block.figure, view.x + p.xIn, view.y + p.yIn, p.widthIn, p.heightIn));
    }
  }
  for (const tag of printedTags(devices, view.x, view.y, tagObstacles(sheet))) {
    page.haloTextIn({
      xIn: tag.xIn,
      yIn: tag.baselineIn,
      text: tag.device.name,
      sizePt: tag.sizePt,
      color: TAG_COLOR,
      halo: TAG_HALO,
      font: TAG_FONT,
      charSpacingPt: tagCharSpacingPt(tag.device.name, tag.sizePt),
    });
  }
}
