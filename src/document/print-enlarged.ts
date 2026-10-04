import type { Device } from "./device.ts";
import { enlargedCaption, enlargedCrop, enlargeFactor, insideCrop, planToFrame, type EnlargedPlan } from "./enlarged-plans.ts";
import { underlayPrints } from "./trace.ts";
import { imageFromBytes, type PdfPageBuilder } from "./pdf-write.ts";
import { drawDevices } from "./print-devices.ts";
import { roundedBoxPath } from "./print-shapes.ts";
import { drawPdfUnderlay, type PdfUnderlaySource } from "./print-underlay-pdf.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { decodeUnderlayBytes } from "./underlay.ts";
import { underlayDisplayOf, underlayWashAlpha } from "./underlay-display.ts";

/** The frame's corner, smaller than the Viewport's 0.42 in: a detail box, not a sheet border. */
export const ENLARGED_RADIUS_IN = 0.12;
const EDGE_IN = 0.014;
const CAPTION_PT = 11;
const CAPTION_GAP_IN = 0.28;
/** print.ts's UNDERLAY_GRAY_DECODE, repeated so this file does not import print.ts back. */
const FADED_DECODE: readonly number[] = [0x7b, 0x82, 0x90].flatMap((value) => [1 - 0.55 * (1 - value / 255), 1]);

type DeviceDocument = Parameters<typeof drawDevices>[1];
type Box = { x: number; y: number; w: number; h: number };

/** The Devices inside the crop, moved to where they print in the frame, at their own paper size. */
export function devicesInEnlargedPlan(devices: readonly Device[], sheet: Sheet, plan: EnlargedPlan): Device[] {
  const crop = enlargedCrop(sheet, plan);
  const view = viewportBoxInches(sheet);
  return devices.flatMap((device) => {
    const p = device.placement;
    if (p.kind !== "placed" || p.sheetId !== sheet.id || !insideCrop(crop, p)) return [];
    const at = planToFrame(sheet, plan, p);
    // drawDevices adds the Viewport's corner back; take it off here.
    return [{ ...device, placement: { ...p, xIn: at.xIn - view.x, yIn: at.yIn - view.y } }];
  });
}

function underlayInFrame(page: PdfPageBuilder, sheet: Sheet, plan: EnlargedPlan, frame: Box, pdfSource: PdfUnderlaySource | null): void {
  const underlay = sheet.viewport.underlay;
  if (!underlay || !underlayPrints(sheet)) return;
  const k = enlargeFactor(sheet, plan);
  const corner = planToFrame(sheet, plan, underlay.placement);
  const place = { x: corner.xIn, y: corner.yIn, w: underlay.placement.widthIn * k, h: underlay.placement.heightIn * k };
  const display = underlayDisplayOf(underlay);
  if (underlay.source.kind === "pdf") {
    if (pdfSource) drawPdfUnderlay(page, pdfSource, frame, place, display);
  } else {
    try {
      const image = imageFromBytes({ mimeType: underlay.source.mimeType, bytes: decodeUnderlayBytes(underlay.source.bytesBase64) });
      if (image) {
        page.imageIn({
          xIn: place.x, yIn: place.y, wIn: place.w, hIn: place.h, widthPx: image.width, heightPx: image.height, bytes: image.bytes, filter: image.filter,
          ...(display.tone === "faded" ? { decode: FADED_DECODE } : {}),
        });
      }
    } catch {
      // A broken image prints an empty frame; the floor plan already shows the same fault.
    }
  }
  const alpha = underlayWashAlpha(display);
  if (alpha > 0) page.save().fillAlpha(alpha).fillRgb("#ffffff").rectIn(frame.x, frame.y, frame.w, frame.h, "f").restore();
}

/**
 * Every enlarged plan on the Sheet: a white frame over the floor plan, the
 * cropped plan and its Devices inside it, the border, and the caption under it.
 */
export function drawEnlargedPlans(page: PdfPageBuilder, document: DeviceDocument, sheet: Sheet, pdfSource: PdfUnderlaySource | null): void {
  for (const plan of sheet.enlargedPlans ?? []) {
    const frame = { x: plan.xIn, y: plan.yIn, w: plan.widthIn, h: plan.heightIn };
    page.save();
    roundedBoxPath(page, frame, ENLARGED_RADIUS_IN, "W n");
    page.fillRgb("#ffffff").rectIn(frame.x, frame.y, frame.w, frame.h, "f");
    underlayInFrame(page, sheet, plan, frame, pdfSource);
    const devices = devicesInEnlargedPlan(document.devices, sheet, plan);
    // No Shapes: the frame's tags step off nothing but each other.
    if (devices.length > 0) drawDevices(page, { ...document, devices }, { ...sheet, shapes: [], pathways: [] });
    page.restore();
    page.save();
    page.strokeRgb("#111111").lineWidthIn(EDGE_IN).dashIn([]);
    roundedBoxPath(page, frame, ENLARGED_RADIUS_IN, "s");
    page.restore();
    page.textIn({ xIn: frame.x, yIn: frame.y + frame.h + CAPTION_GAP_IN, text: enlargedCaption(sheet, plan, (document as { readonly printPaper?: string }).printPaper === "ansiB" ? "half" : "arch-d"), sizePt: CAPTION_PT, font: "F2", color: "#111111" });
  }
}
