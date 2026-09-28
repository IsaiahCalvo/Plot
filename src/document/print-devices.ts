import { placeTags, tagPxFor } from "../sheet/device-tags.ts";
import { findBlock, placedDevicesOnSheet, type Device, type Stencil } from "./device.ts";
import { isLayerHidden } from "./layers.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { figureOperators } from "./print-figures.ts";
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

export type PrintedTag = { readonly device: Placed; readonly xIn: number; readonly baselineIn: number; readonly sizePt: number };

/**
 * Where each tag prints: the screen's own side-picking (device-tags.ts), run in
 * paper inches instead of screen pixels, so neighbouring tags stand clear of
 * each other and of every glyph, as on the desk at 100%.
 */
export function printedTags(devices: readonly Placed[], originX: number, originY: number): PrintedTag[] {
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
  );
  return items.map((item, index) => {
    const place = places[index] ?? { dx: -item.w * px / 2, dy: (item.glyph.bottom - item.cy) * px + 1 };
    const sizeIn = item.sizePt / 72;
    const top = item.cy + place.dy / px;
    return {
      device: item.device,
      xIn: item.cx + place.dx / px,
      baselineIn: top + (item.h - sizeIn) / 2 + sizeIn * 0.8,
      sizePt: item.sizePt,
    };
  });
}

/** Every placed Device on a visible layer: its Block figure, then its tag. */
export function drawDevices(page: PdfPageBuilder, document: { stencil: Stencil; devices: readonly Device[] }, sheet: Sheet): void {
  const view = viewportBoxInches(sheet);
  const devices = placedDevicesOnSheet(document.devices, sheet.id).filter(
    (device): device is Placed => device.placement.kind === "placed" && !isLayerHidden(sheet.layerStates, device.layerId),
  );
  for (const device of devices) {
    const block = findBlock(document.stencil, device.blockId);
    const p = device.placement;
    if (block) {
      page.raw(figureOperators(block.figure, view.x + p.xIn, view.y + p.yIn, p.widthIn, p.heightIn));
    }
  }
  for (const tag of printedTags(devices, view.x, view.y)) {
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
