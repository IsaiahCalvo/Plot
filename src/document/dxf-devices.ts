import { leaderPieces } from "./bubble-place.ts";
import { placedDevicesOnSheet, type Device } from "./device.ts";
import { drawnAt, fanShifts } from "./device-fan.ts";
import { CAP_SHARE, pathPoints } from "./dxf-shapes.ts";
import { dxfLayerName, type DxfAttDef, type DxfAttrib, type DxfBlock, type DxfEntity, type DxfPoint } from "./dxf-out.ts";
import type { Point } from "./geom.ts";
import { headEndStacks, stackLabelPt } from "./head-end-stack.ts";
import { deviceInkLayer, LAYER_TAGS } from "./layers.ts";
import type { PlotDocument } from "./model.ts";
import { drawnSymbol, type SymbolKey, type SymbolStyle } from "./plan-symbols.ts";
import type { PlanTextBox } from "./plan-text.ts";
import { paperTagsFor, tagSizePt } from "./print-devices.ts";
import { FIGURE_BOX, figureElements } from "./print-figures.ts";
import type { FigSegment } from "./print-svg-path.ts";
import type { Sheet } from "./sheet.ts";
import { bubbleWordsOf } from "./tag-bubble.ts";

/**
 * Placed Blocks as a DXF BLOCK per symbol and an INSERT per Device, the way
 * AutoCAD keeps a camera: the symbol drawn once in its 24-unit box (centered,
 * y up), then each Device inserted at its spot, scaled to its paper size and
 * turned. The Tag, Cable and Typical ride along as attributes, so an engineer
 * can list them with AutoCAD's Data Extraction. The tag sits where the plan
 * prints it; Cable and Typical show only when the plan prints the split bubble.
 */

export type DxfDeviceCtx = {
  readonly to: (p: Point) => DxfPoint;
  readonly len: (paperIn: number) => number;
  readonly layer: (layerId: string) => string;
  /** Paper inches of line to lineweight millimeters on the printed page. */
  readonly weightMm: (paperIn: number) => number;
};

type Placed = Device & { readonly placement: Extract<Device["placement"], { kind: "placed" }> };

const HALF = FIGURE_BOX / 2;

/** A figure point (24-unit box, y down) in the block's own units: centered, y up. */
function inBlock(p: { x: number; y: number }): DxfPoint {
  return { x: p.x - HALF, y: HALF - p.y };
}

function subpaths(segments: readonly FigSegment[]): { points: DxfPoint[]; closed: boolean }[] {
  const out: { points: DxfPoint[]; closed: boolean }[] = [];
  let start: Point | null = null;
  let segs: ({ kind: "L"; to: Point } | { kind: "C"; c1: Point; c2: Point; to: Point })[] = [];
  let closed = false;
  const flush = (): void => {
    if (start && segs.length) out.push({ points: pathPoints({ start, segments: segs }).map((p) => inBlock({ x: p.xIn, y: p.yIn })), closed });
    segs = [];
    closed = false;
  };
  const pt = (p: { x: number; y: number }): Point => ({ xIn: p.x, yIn: p.y });
  for (const seg of segments) {
    if (seg.kind === "M") {
      flush();
      start = pt(seg.to);
    } else if (seg.kind === "L") segs.push({ kind: "L", to: pt(seg.to) });
    else if (seg.kind === "C") segs.push({ kind: "C", c1: pt(seg.c1), c2: pt(seg.c2), to: pt(seg.to) });
    else {
      closed = true;
      flush();
    }
  }
  flush();
  return out;
}

/** One symbol's BLOCK: each filled shape a solid HATCH in its color, each outline an LWPOLYLINE. */
export function symbolBlock(name: string, key: SymbolKey, style: SymbolStyle, unitIn: number, ctx: Pick<DxfDeviceCtx, "weightMm">): DxfBlock {
  const entities: DxfEntity[] = [];
  for (const element of figureElements(key, style, 0)) {
    const { fill, stroke, width } = element.paint;
    for (const sub of subpaths(element.segments)) {
      if (sub.points.length < 2) continue;
      if (fill && sub.points.length > 2) entities.push({ layer: "0", color: fill, kind: "hatch", rings: [sub.points] });
      if (stroke) entities.push({ layer: "0", color: stroke, weightMm: ctx.weightMm(width * unitIn), kind: "polyline", points: sub.points, closed: sub.closed });
    }
  }
  const attdefs: DxfAttDef[] = [
    { tag: "TAG", prompt: "Tag", at: { x: 0, y: -HALF - 6 }, height: 5 },
    { tag: "CABLE", prompt: "Cable", at: { x: -6, y: -HALF - 14 }, height: 4, invisible: true },
    { tag: "TYPICAL", prompt: "Typical", at: { x: 6, y: -HALF - 14 }, height: 4, invisible: true },
  ];
  return { name, entities, attdefs };
}

/** The tag's attributes: where the plan prints it, or under the symbol when the plan has no spot for it (a hidden Layer). */
function tagParts(document: PlotDocument, device: Placed, tag: ReturnType<typeof paperTagsFor> extends ReadonlyMap<string, infer T> ? T | undefined : never, ctx: DxfDeviceCtx): { attribs: DxfAttrib[]; marks: DxfEntity[] } {
  const p = device.placement;
  const tagsLayer = ctx.layer(LAYER_TAGS);
  const words = bubbleWordsOf(document, device);
  const sizeIn = (tag?.sizePt ?? tagSizePt(document.tagSizePt)) / 72;
  const height = ctx.len(sizeIn * CAP_SHARE);
  const box = tag?.box ?? { left: -0.3, right: 0.3, top: p.heightIn / 2 + 0.04, bottom: p.heightIn / 2 + 0.04 + sizeIn * 1.2 };
  const cx = p.xIn + (box.left + box.right) / 2;
  const cy = p.yIn + (box.top + box.bottom) / 2;
  const marks: DxfEntity[] = [];
  const attrib = (tagName: string, text: string, at: Point, invisible: boolean, h = height): DxfAttrib => ({ tag: tagName, text, at: ctx.to(at), height: h, align: "middle", layer: tagsLayer, color: "#000000", ...(invisible ? { invisible } : {}) });
  if (tag?.leader) {
    for (const seg of leaderPieces(p.xIn, p.yIn, tag.leader)) marks.push({ layer: tagsLayer, color: "#000000", kind: "line", a: ctx.to({ xIn: seg.a.x, yIn: seg.a.y }), b: ctx.to({ xIn: seg.b.x, yIn: seg.b.y }) });
  }
  if (!tag?.bubbleIn) {
    return { attribs: [attrib("TAG", device.name, { xIn: cx, yIn: cy }, false), attrib("CABLE", words.cable, { xIn: cx, yIn: cy }, true), attrib("TYPICAL", words.typical, { xIn: cx, yIn: cy }, true)], marks };
  }
  // The split bubble: its ring, the cross line, the half line, the tag above and Cable and Typical below.
  const r = tag.bubbleIn / 2;
  const look = { layer: tagsLayer, color: "#000000" };
  marks.push({ ...look, kind: "circle", center: ctx.to({ xIn: cx, yIn: cy }), r: ctx.len(r) });
  const small = ctx.len(Math.min(sizeIn, r * 0.7) * CAP_SHARE);
  if (words.cable || words.typical) {
    marks.push({ ...look, kind: "line", a: ctx.to({ xIn: cx - r, yIn: cy }), b: ctx.to({ xIn: cx + r, yIn: cy }) });
    marks.push({ ...look, kind: "line", a: ctx.to({ xIn: cx, yIn: cy }), b: ctx.to({ xIn: cx, yIn: cy + r }) });
  }
  const split = Boolean(words.cable || words.typical);
  return {
    attribs: [
      attrib("TAG", device.name, { xIn: cx, yIn: split ? cy - r * 0.45 : cy }, false, small),
      attrib("CABLE", words.cable, { xIn: cx - r * 0.45, yIn: cy + r * 0.45 }, !split, small),
      attrib("TYPICAL", words.typical, { xIn: cx + r * 0.45, yIn: cy + r * 0.45 }, !split, small),
    ],
    marks,
  };
}

export type DxfDevices = { readonly blocks: DxfBlock[]; readonly entities: DxfEntity[]; readonly placed: number; readonly noSymbol: number };

/** Every placed Device on the Page, its hidden ones too (their Layer is off in the file). */
export function deviceEntities(document: PlotDocument, sheet: Sheet, ctx: DxfDeviceCtx, planText?: readonly PlanTextBox[]): DxfDevices {
  const shifts = fanShifts(document.devices, sheet.id);
  const every = placedDevicesOnSheet(document.devices, sheet.id)
    .filter((device): device is Placed => device.placement.kind === "placed")
    .map((device) => drawnAt(device, shifts));
  // Many like panels at one closet print as one symbol with their run of tags (head-end-stack.ts): so here too.
  const stacks = headEndStacks(document, every);
  const folded = new Set(stacks.flatMap((stack) => stack.rest.map((device) => device.id)));
  const tags = paperTagsFor(document, sheet, planText);
  const blocks = new Map<string, DxfBlock>();
  const entities: DxfEntity[] = [];
  let noSymbol = 0;
  for (const device of every) {
    if (folded.has(device.id)) continue;
    const drawn = drawnSymbol(document, device);
    if (!drawn) {
      noSymbol += 1;
      continue;
    }
    const p = device.placement;
    const unitIn = Math.min(p.widthIn, p.heightIn) / FIGURE_BOX;
    const name = dxfLayerName(`PLOT ${drawn.style} ${drawn.key}`).replace(/ /g, "_");
    if (!blocks.has(name)) blocks.set(name, symbolBlock(name, drawn.key, drawn.style, unitIn, ctx));
    const layer = ctx.layer(deviceInkLayer(device));
    const { attribs, marks } = tagParts(document, device, tags.get(device.id), ctx);
    if (device.spotAt) {
      marks.push({ layer, kind: "line", a: ctx.to({ xIn: p.xIn, yIn: p.yIn }), b: ctx.to({ xIn: p.xIn + device.spotAt.dxIn, yIn: p.yIn + device.spotAt.dyIn }) });
    }
    entities.push({ layer, kind: "insert", block: name, at: ctx.to({ xIn: p.xIn, yIn: p.yIn }), scale: ctx.len(unitIn), rotDeg: -drawn.turnDeg, attribs }, ...marks);
  }
  for (const stack of stacks) {
    const p = stack.lead.placement;
    const sizeIn = stackLabelPt(tagSizePt(document.tagSizePt)) / 72;
    entities.push({ layer: ctx.layer(LAYER_TAGS), color: "#000000", kind: "mtext", at: ctx.to({ xIn: p.xIn, yIn: p.yIn + p.heightIn / 2 + 0.04 }), height: ctx.len(sizeIn * CAP_SHARE), width: ctx.len(2), text: stack.label, attach: 2 });
  }
  return { blocks: [...blocks.values()], entities, placed: every.length, noSymbol };
}
