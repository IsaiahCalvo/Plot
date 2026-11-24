import type { Device } from "../document/device.ts";
import { isDeviceHidden, isLayerHidden, LAYER_TAGS } from "../document/layers.ts";
import { aimBearingDeg, partSpotsOn, type PartSpot } from "../document/part-spots.ts";
import { beamDirection, PART_BEAM_IN, PART_DOT_IN, PART_SPOT_INK } from "../document/print-part-spots.ts";
import { tagSizePt } from "../document/print-devices.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { deskFades, deviceFade, fadeAttr } from "../document/layer-fade.ts";

/**
 * The part spots on a plan (part-spots.ts: a donor antenna on the roof aerial), drawn on the desk as Issue prints
 * them (print-part-spots.ts): a dot, a wedge pointing the way it aims, its tag above and its aim at the tip. The
 * desk drew none, so Black Horse Pike's roof plan said "Blocks: None yet" over a page that prints eight antennas.
 * They take no clicks: `plot device part` places and moves them.
 */

const BEAM_HALF_DEG = 20;
const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v: number): string => v.toFixed(1);

function spotSvg(sheet: Sheet, spot: PartSpot, px: number, ink: string, sizePt: number | null): string {
  const at = { x: spot.xIn * px, y: spot.yIn * px };
  const bearing = aimBearingDeg(spot.aim);
  let tip = at;
  let beam = "";
  if (bearing !== null) {
    const dir = beamDirection(sheet, bearing);
    const half = (BEAM_HALF_DEG * Math.PI) / 180;
    const reach = PART_BEAM_IN * px;
    const side = (sign: number) => `${n(at.x + reach * (dir.dx * Math.cos(half) - sign * dir.dy * Math.sin(half)))},${n(at.y + reach * (dir.dy * Math.cos(half) + sign * dir.dx * Math.sin(half)))}`;
    beam = `<polygon points="${n(at.x)},${n(at.y)} ${side(1)} ${side(-1)}" fill="${ink}" stroke="${ink}" stroke-width="${n(0.012 * px)}" />`;
    tip = { x: at.x + dir.dx * (PART_BEAM_IN + 0.16) * px, y: at.y + dir.dy * (PART_BEAM_IN + 0.16) * px };
  }
  const r = PART_DOT_IN * px;
  const dot = `<circle cx="${n(at.x)}" cy="${n(at.y)}" r="${n(r)}" fill="#ffffff" stroke="${ink}" stroke-width="${n(0.024 * px)}" /><circle cx="${n(at.x)}" cy="${n(at.y)}" r="${n(r * 0.45)}" fill="${ink}" />`;
  if (sizePt === null) return beam + dot;
  const fs = (sizePt / 72) * px;
  const text = (x: number, y: number, words: string, weight: number) =>
    `<text x="${n(x)}" y="${n(y)}" font-size="${n(fs)}" font-weight="${weight}" text-anchor="middle" fill="${ink}" stroke="#ffffff" stroke-width="${n(fs * 0.25)}" paint-order="stroke">${esc(words)}</text>`;
  const tag = spot.tag ? text(at.x, at.y - r - 0.1 * px, spot.tag, 700) : "";
  const aim = spot.aim ? text(tip.x, tip.y + fs * 0.35, spot.aim, 400) : "";
  return beam + dot + tag + aim;
}

/** The desk's part spot layer for this Sheet, in Viewport pixels; empty when the Sheet has none. */
export function renderPartSpotLayerHtml(input: { readonly document: { readonly devices: readonly Device[]; readonly blackSymbols?: true; readonly tagSizePt?: number }; readonly sheet: Sheet; readonly pxPerIn: number }): string {
  const { sheet, pxPerIn: px } = input;
  const spots = partSpotsOn(input.document.devices, sheet.id).filter(({ device }) => !isDeviceHidden(sheet.layerStates, device));
  if (spots.length === 0) return "";
  const view = viewportBoxInches(sheet);
  const sizePt = isLayerHidden(sheet.layerStates, LAYER_TAGS) ? null : tagSizePt(input.document.tagSizePt);
  const ink = input.document.blackSymbols ? "#000000" : PART_SPOT_INK;
  const body = spots.map(({ device, spot }) => `<g data-part-spot="${esc(device.id)}"${fadeAttr(deviceFade(deskFades(), device))}>${spotSvg(sheet, spot, px, ink, sizePt)}</g>`).join("");
  return `<svg class="part-spots-layer" data-part-spots viewBox="0 0 ${view.w * px} ${view.h * px}" aria-hidden="true">${body}</svg>`;
}
