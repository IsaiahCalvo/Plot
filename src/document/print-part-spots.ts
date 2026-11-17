import type { Device } from "./device.ts";
import { deviceInkLayer, isDeviceHidden, isLayerHidden, LAYER_TAGS } from "./layers.ts";
import { aimBearingDeg, partSpotsOn, type PartSpot } from "./part-spots.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { tagSizePt } from "./print-devices.ts";

/**
 * A part of a Device's Typical placed on a plan (part-spots.ts), as EDC marks a donor antenna on the roof aerial
 * (Black Horse Pike page 7): a red dot for the antenna and a red wedge, its beam, pointing the way it aims, with its
 * tag above ("EXT-1") and its aim at the wedge's tip ("E"). Red as EDC draws it; black when the job prints black.
 * Words wear a paper halo so they read over the aerial, as a Device's tag does, at the job's tag size. Sizes are
 * on the set's own sheet (Arch D); an 11x17 set halves the whole page as it writes it.
 */

export const PART_SPOT_INK = "#c00000";
/** The dot's radius and the beam's reach and half width, paper inches and degrees. */
export const PART_DOT_IN = 0.09;
export const PART_BEAM_IN = 0.6;
const BEAM_HALF_DEG = 20;
const HALO = "#ffffff";

/** Paper unit vector for a compass bearing on this plan: north turns with the plan's north arrow. */
export function beamDirection(sheet: Pick<Sheet, "north">, bearingDeg: number): { dx: number; dy: number } {
  const rad = (((sheet.north?.deg ?? 0) + bearingDeg) * Math.PI) / 180;
  return { dx: Math.sin(rad), dy: -Math.cos(rad) };
}

function drawOne(page: PdfPageBuilder, sheet: Sheet, spot: PartSpot, at: { x: number; y: number }, ink: string, words: number | null): void {
  const bearing = aimBearingDeg(spot.aim);
  const tip = { x: at.x, y: at.y };
  if (bearing !== null) {
    const dir = beamDirection(sheet, bearing);
    const half = (BEAM_HALF_DEG * Math.PI) / 180;
    const side = (sign: number) => ({
      xIn: at.x + PART_BEAM_IN * (dir.dx * Math.cos(half) - sign * dir.dy * Math.sin(half)),
      yIn: at.y + PART_BEAM_IN * (dir.dy * Math.cos(half) + sign * dir.dx * Math.sin(half)),
    });
    page.fillRgb(ink).strokeRgb(ink).lineWidthIn(0.012).pathIn({ xIn: at.x, yIn: at.y }, [{ kind: "L", to: side(1) }, { kind: "L", to: side(-1) }], "b");
    tip.x = at.x + dir.dx * (PART_BEAM_IN + 0.16);
    tip.y = at.y + dir.dy * (PART_BEAM_IN + 0.16);
  }
  page.fillRgb(HALO).strokeRgb(ink).lineWidthIn(0.024).circleIn(at.x, at.y, PART_DOT_IN, "b");
  page.fillRgb(ink).circleIn(at.x, at.y, PART_DOT_IN * 0.45, "f");
  if (words === null) return;
  const size = words;
  if (spot.tag) {
    const wide = boldWidthIn(spot.tag, size);
    page.haloTextIn({ xIn: at.x - wide / 2, yIn: at.y - PART_DOT_IN - 0.1, text: spot.tag, sizePt: size, color: ink, halo: HALO, font: "F2" });
  }
  if (spot.aim) {
    const wide = regularWidthIn(spot.aim, size);
    page.haloTextIn({ xIn: tip.x - wide / 2, yIn: tip.y + (size / 72) * 0.35, text: spot.aim, sizePt: size, color: ink, halo: HALO, font: "F1" });
  }
}

/** Every part spot on this Sheet, on the Layer of the Device it belongs to. Words only while the Tags Layer shows. */
export function drawPartSpots(page: PdfPageBuilder, document: { readonly devices: readonly Device[]; readonly blackSymbols?: true; readonly tagSizePt?: number }, sheet: Sheet): void {
  const spots = partSpotsOn(document.devices, sheet.id);
  if (spots.length === 0) return;
  const view = viewportBoxInches(sheet);
  const words = isLayerHidden(sheet.layerStates, LAYER_TAGS) ? null : tagSizePt(document.tagSizePt);
  const ink = document.blackSymbols ? "#000000" : PART_SPOT_INK;
  for (const { device, spot } of spots) {
    if (isDeviceHidden(sheet.layerStates, device)) continue;
    page.inLayer(deviceInkLayer(device), () => drawOne(page, sheet, spot, { x: view.x + spot.xIn, y: view.y + spot.yIn }, ink, words));
  }
}
