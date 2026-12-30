import { placeTags, type PaperTag } from "../sheet/device-tags.ts";
import { ZONE_DISC_REACH, zoneDiscColors } from "./print-zone-colors.ts";
import { DEVICE_PLATE_PAD_IN, planNeedsCasing } from "./underlay-display.ts";
import { DEFAULT_TAG_PT, MIN_TAG_PT, findBlock, placedDevicesOnSheet, type Device, type DeviceTagKept, type Stencil } from "./device.ts";
import { isLayerHidden, LAYER_PATHWAYS, LAYER_TAGS, LAYER_VIEW_CONES, LAYER_WALLS, isDeviceHidden, deviceInkLayer } from "./layers.ts";
import { deviceViewCone } from "./view-cone-resolve.ts";
import type { PlanTextBox } from "./plan-text.ts";
import { planLegend, planLegendOn } from "./plan-legend.ts";
import { planBoxes } from "./plan-boxes.ts";
import type { FrontHost } from "./front-data.ts";
import { allSheets, viewportBoxInches, type PlotLike, type Sheet } from "./sheet.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { deviceFade, tagFade } from "./layer-fade.ts";
import { blockArt, drawCustomSymbol } from "./custom-symbol.ts";
import { figureOperators, screened } from "./print-figures.ts";
import { isFuture } from "./device-status.ts";
import { drawMovedFrom, drawSpotLeader, drawSpotMark, drawStatusMark, lookOf } from "./print-device-status.ts";
import { geometryForSnap, type SnapSegment } from "./snap.ts";
import { pageScaleOf, printedScaleOn, scaleOfLabel } from "./scale.ts";
import { BUBBLE_FONT, bubbleWordWidthIn, TAG_FONT, tagCharSpacingPt, tagWidthIn } from "./print-tag-font.ts";
import { glyphReachIn } from "./glyph-reach.ts";
import { drawnSymbol, type SymbolHost } from "./plan-symbols.ts";
import { shapePrintPaths } from "./print-shape-geometry.ts";
import { frameOf } from "./frame-hold.ts";
import { enlargedCrop } from "./enlarged-plans.ts";
import { wallScene, wordsAndGlyphs, zoneTagLines } from "./wall-scene.ts";
import { printedMarkerNumber } from "./notes.ts";
import { notesFrameAsPrinted } from "./notes-fit.ts";
import { notesBackingBox } from "./print-notes.ts";
import { markerOval, markerText } from "./print-markers.ts";
import { deviceBlocks, matchLabelBox, printedMatchLabel } from "./print-match-lines.ts";
import { matchLineText } from "./match-lines.ts";
import { pathwayScene } from "./pathway-scene.ts";
import { drawnAt, fanShifts } from "./device-fan.ts";
import { headEndStacks, stackLabelPt } from "./head-end-stack.ts";
import { widthOf } from "./front-layout-kit.ts";
import { BUBBLE_GAP_IN, type BubbleLeader, bubbleLeader, edgeReach, kneeLeader, LEADER_FROM_IN, leaderPieces, placeBubbles } from "./bubble-place.ts";
import { BUBBLE_STROKE_IN, BUBBLE_WORD_STROKE_PT, bubbleDiameterIn, bubbleLayout, bubblesOn, bubbleWordsIn, bubbleWordsOf, sheetWordPt, tagsOnPlan, type BubbleHost, type TagFit } from "./tag-bubble.ts";

/**
 * Printed sizes that the screen holds in screen pixels are read at 100%, the
 * zoom where one paper inch is 96 CSS px. That makes the print a fixed paper
 * size, whatever zoom he left the desk at.
 */
export const PRINT_PX_PER_IN = 96;

/** `.device-label` is 10 px type on a 12 px line, scaled to the tag size. */
const TAG_LINE_RATIO = 1.2;
export const TAG_COLOR = "#000000";

/** A later phase's tag prints screened like its symbol (device-status.ts); every other tag in TAG_COLOR. */
function tagInk(device: Device): string {
  return isFuture(device) ? screened(TAG_COLOR) : TAG_COLOR;
}
const TAG_HALO = "#ffffff";

/**
 * The tag's printed size: the Project's tag size, never under 3/32 in (6.75 pt),
 * the US National CAD Standard floor for plotted text. Tags are annotation, so
 * the size is the same on every Sheet whatever the plan's scale or the glyph.
 */
export function tagSizePt(projectPt: number = DEFAULT_TAG_PT): number {
  return Math.max(MIN_TAG_PT, Number.isFinite(projectPt) ? projectPt : DEFAULT_TAG_PT);
}

type TagDocument = BubbleHost & { readonly tagSizePt?: number; readonly tagFit?: TagFit | "auto"; readonly sections?: PlotLike["sections"]; readonly stencil?: Stencil; readonly layers?: readonly unknown[]; readonly lineSymbols?: true; readonly symbolStyles?: SymbolHost["symbolStyles"] };

export type ConeAim = { readonly headingDeg: number; readonly spreadDeg: number };

/**
 * The cameras whose cones show on this Sheet, by Device id: a bubble keeps
 * off its camera's view. Nothing while the View cones Layer is off.
 */
export function coneAims(document: TagDocument, sheet: Sheet): ReadonlyMap<string, ConeAim> {
  const aims = new Map<string, ConeAim>();
  if (!document.stencil || isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES)) return aims;
  const doc = { typicals: document.typicals, stencil: document.stencil };
  for (const device of placedDevicesOnSheet(document.devices, sheet.id)) {
    const cone = deviceViewCone(doc, sheet, device);
    // A multi-head camera looks every way: no side is clear of it.
    if (cone && cone.polygons.length === 1) aims.set(device.id, { headingDeg: cone.headingDeg, spreadDeg: cone.angleDeg });
  }
  return aims;
}

type Placed = Device & { placement: Extract<Device["placement"], { kind: "placed" }> };

export type PrintedTag = {
  readonly device: Placed;
  readonly xIn: number;
  readonly baselineIn: number;
  readonly sizePt: number;
  /** The tag's box and leader in paper inches from the Device's center. */
  readonly box: { left: number; top: number; right: number; bottom: number };
  readonly leader?: BubbleLeader;
};

/** The arrow end of a home run counts this many times over: a bubble steps a ring away rather than hide it. */
const ARROW_WEIGHT = 4;
const ARROW_REACH_IN = 0.2;
/** A Wall's face counts this many times over (4 x a line's cost is more than one ring out, bubble-place.ts). */
const WALL_WEIGHT = 4;

/**
 * Cable routes a tag keeps off: every leg, and a home run's last 0.2 in (its
 * arrowhead and TO IDF-1) weighted so a bubble never sits on the closet end.
 */
function pathwayObstacles(sheet: Sheet): SnapSegment[] {
  const out: SnapSegment[] = [];
  for (const pathway of sheet.pathways ?? []) {
    if (isLayerHidden(sheet.layerStates, pathway.layerId)) continue;
    const pts = pathway.points;
    for (let i = 1; i < pts.length; i += 1) out.push({ a: pts[i - 1]!, b: pts[i]! });
    const end = pts[pts.length - 1];
    const before = pts[pts.length - 2];
    if (pathway.kind !== "homeRun" || !end || !before) continue;
    const len = Math.hypot(end.xIn - before.xIn, end.yIn - before.yIn) || 1;
    const t = Math.min(1, ARROW_REACH_IN / len);
    const from = { xIn: end.xIn + (before.xIn - end.xIn) * t, yIn: end.yIn + (before.yIn - end.yIn) * t };
    for (let k = 0; k < ARROW_WEIGHT; k += 1) out.push({ a: from, b: end });
  }
  return out;
}

/** Drawn lines tags keep off, in the Viewport's inches: every visible Shape's segments. */
export function tagObstacles(sheet: Sheet): SnapSegment[] {
  const segments = [...geometryForSnap({ sheet, devices: [] }).segments, ...pathwayObstacles(sheet)];
  // A Wall he drew is the building, as thick as it prints: a bubble steps a ring out before it covers either
  // face (St Leos round 2: ACP-1-02's bubble sat across a black wall with clear floor one step away). Each face
  // counts WALL_WEIGHT times, so one face alone outweighs a ring.
  for (const shape of sheet.shapes) {
    const g = shape.geom;
    if (g.kind !== "wall" || isLayerHidden(sheet.layerStates, shape.layerId)) continue;
    const len = Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn);
    if (len < 1e-6) continue;
    const nx = (-(g.b.yIn - g.a.yIn) / len) * (g.thicknessIn / 2);
    const ny = ((g.b.xIn - g.a.xIn) / len) * (g.thicknessIn / 2);
    for (const side of [1, -1]) {
      const face = { a: { xIn: g.a.xIn + nx * side, yIn: g.a.yIn + ny * side }, b: { xIn: g.b.xIn + nx * side, yIn: g.b.yIn + ny * side } };
      for (let k = 0; k < WALL_WEIGHT; k += 1) segments.push(face);
    }
  }
  // Arrowheads and callout heads are wider than their shaft: a tag keeps off
  // the whole head, as it keeps off another tag (critique 3, finding 8).
  for (const shape of sheet.shapes) {
    if ((shape.geom.kind !== "arrow" && shape.geom.kind !== "callout") || isLayerHidden(sheet.layerStates, shape.layerId)) {
      continue;
    }
    for (const path of shapePrintPaths(shape)) {
      if (!path.undashed) continue;
      const pts = [path.start, ...path.segments.map((seg) => seg.to)];
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        segments.push({ a: { xIn: a.xIn, yIn: a.yIn }, b: { xIn: b.xIn, yIn: b.yIn } });
      }
    }
  }
  return segments;
}

/**
 * Where each tag prints: the screen's own side-picking (device-tags.ts), run in
 * paper inches instead of screen pixels, so neighboring tags stand clear of
 * each other and of every glyph, as on the desk at 100%.
 */
export function printedTags(
  devices: readonly Placed[],
  originX: number,
  originY: number,
  obstacles: readonly SnapSegment[] = [],
  projectPt: number = DEFAULT_TAG_PT,
  /** The Viewport's clear box in the same paper inches: a tag stays inside it. */
  bounds?: { left: number; top: number; right: number; bottom: number },
  /** Split bubbles of this diameter instead of name tags (tag-bubble.ts). */
  bubbleIn?: number,
  /** Cameras whose cones show (coneAims): their bubbles keep off the view. */
  aims?: ReadonlyMap<string, ConeAim>,
  /** The plan's own words in the Viewport's inches (plan-text-read.ts). */
  planText?: readonly PlanTextBox[],
  /** The job the glyphs print from: a leader then ends on the symbol's outline. */
  symbols?: SymbolHost,
  /** A long tag's own larger bubble, by Device id (ownBubblesIn). */
  ownIn?: ReadonlyMap<string, number>,
): PrintedTag[] {
  const sizePt = tagSizePt(projectPt);
  const items = devices.map((device) => {
    const p = device.placement;
    const cx = originX + p.xIn;
    const cy = originY + p.yIn;
    const own = bubbleIn ? (ownIn?.get(device.id) ?? bubbleIn) : undefined;
    const w = own ?? tagWidthIn(device.name, sizePt);
    const h = own ?? (sizePt / 72) * TAG_LINE_RATIO;
    const glyph = { left: cx - p.widthIn / 2, top: cy - p.heightIn / 2, right: cx + p.widthIn / 2, bottom: cy + p.heightIn / 2 };
    return { device, cx, cy, sizePt, w, h, glyph };
  });
  items.sort((a, b) => a.glyph.top - b.glyph.top || a.glyph.left - b.glyph.left);
  if (bubbleIn) return printedBubbles(items, obstacles, originX, originY, bubbleIn, bounds, aims, planText, symbols);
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
    bounds ? { left: bounds.left * px, top: bounds.top * px, right: bounds.right * px, bottom: bounds.bottom * px } : undefined,
  );
  return items.map((item, index) => {
    if (item.device.tagAt) return pinnedTag(item);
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

type TagItem = { device: Placed; cx: number; cy: number; sizePt: number; w: number; h: number };

/**
 * A name tag he dragged: centered where he left it, with a leader from the
 * glyph's edge to the tag's nearest point once it stands clear of the glyph.
 */
function pinnedTag(item: TagItem): PrintedTag {
  const at = item.device.tagAt!;
  const p = item.device.placement;
  const box = { left: at.dxIn - item.w / 2, top: at.dyIn - item.h / 2, right: at.dxIn + item.w / 2, bottom: at.dyIn + item.h / 2 };
  const sizeIn = item.sizePt / 72;
  const nx = Math.min(Math.max(0, box.left), box.right);
  const ny = Math.min(Math.max(0, box.top), box.bottom);
  const away = Math.max(Math.abs(nx) - p.widthIn / 2, Math.abs(ny) - p.heightIn / 2);
  const len = Math.hypot(nx, ny) || 1;
  const reach = Math.min(p.widthIn, p.heightIn) / 2 + 0.01;
  const leader = away > LEADER_FROM_IN ? { x1: (nx / len) * reach, y1: (ny / len) * reach, x2: nx, y2: ny } : undefined;
  return {
    device: item.device,
    xIn: item.cx + box.left,
    baselineIn: item.cy + box.top + (item.h - sizeIn) / 2 + sizeIn * 0.8,
    sizePt: item.sizePt,
    box,
    ...(leader ? { leader } : {}),
  };
}

/** How far a hand-set ring may reach over a neighbour's symbol before its spot is dropped: a touch at the edge is his choice. */
const PIN_ON_SYMBOL_SLACK_IN = 0.03;

/** Split bubbles, set Schneider's way (bubble-place.ts). */
function printedBubbles(
  items: readonly TagItem[],
  obstacles: readonly SnapSegment[],
  originX: number,
  originY: number,
  diameterIn: number,
  bounds?: { left: number; top: number; right: number; bottom: number },
  aims?: ReadonlyMap<string, ConeAim>,
  planText: readonly PlanTextBox[] = [],
  symbols?: SymbolHost,
): PrintedTag[] {
  // item.w is the bubble's own diameter: the Sheet's, or a long tag's larger one.
  // His own spots, each settled against its symbol. A spot set for a smaller ring can land on another
  // hand-set bubble once the ring grows (Saddle River's three amplifiers, 0.25 in apart): the later one
  // then finds its own clear spot, as an unpinned tag does, so no two rings ever print lapped.
  const pins: ({ dxIn: number; dyIn: number; knee?: { dxIn: number; dyIn: number } } | undefined)[] = [];
  items.forEach((item, index) => {
    const set = item.device.tagAt ? settledBubbleSpot(item.device.placement.widthIn, item.device.placement.heightIn, item.device.tagAt, item.w / 2, edgeOf(symbols, item.device).edge) : undefined;
    // A spot past the frame's clear box comes back inside it: no bubble prints across the frame line (Watchung SPK-1-177).
    const r = item.w / 2;
    const spot = set && bounds && bounds.right - bounds.left > item.w && bounds.bottom - bounds.top > item.w
      ? { dxIn: Math.min(Math.max(item.cx + set.dxIn, bounds.left + r), bounds.right - r) - item.cx, dyIn: Math.min(Math.max(item.cy + set.dyIn, bounds.top + r), bounds.bottom - r) - item.cy }
      : set;
    const lapped = spot && pins.some((other, k) => other && Math.hypot(item.cx + spot.dxIn - items[k]!.cx - other.dxIn, item.cy + spot.dyIn - items[k]!.cy - other.dyIn) < (item.w + items[k]!.w) / 2 - 0.002);
    // A spot that covers another Device's symbol hides that Device (Saddle River's amplifier bubbles over the AMP boxes).
    const onSymbol = spot && items.some((other, k) => {
      if (k === index) return false;
      const p = other.device.placement;
      const nx = Math.min(Math.max(item.cx + spot.dxIn, other.cx - p.widthIn / 2), other.cx + p.widthIn / 2);
      const ny = Math.min(Math.max(item.cy + spot.dyIn, other.cy - p.heightIn / 2), other.cy + p.heightIn / 2);
      return Math.hypot(item.cx + spot.dxIn - nx, item.cy + spot.dyIn - ny) < r - PIN_ON_SYMBOL_SLACK_IN;
    });
    // His bend goes with his spot while the bubble stands where he typed it; a spot Plot pulled in has none.
    const typed = item.device.tagAt;
    const knee = spot && typed && Math.hypot(spot.dxIn - typed.dxIn, spot.dyIn - typed.dyIn) < 1e-6 ? typed.knee : undefined;
    pins[index] = lapped || onSymbol ? undefined : spot && knee ? { dxIn: spot.dxIn, dyIn: spot.dyIn, knee } : spot;
  });
  const places = placeBubbles(
    items.map((item, index) => ({ cx: item.cx, cy: item.cy, w: item.device.placement.widthIn, h: item.device.placement.heightIn, ...(pins[index] ? { pinned: pins[index]! } : {}), ...keptOf(item), ...aimOf(aims, item.device.id), ...edgeOf(symbols, item.device), ...(item.w > diameterIn ? { r: item.w / 2 } : {}) })),
    diameterIn,
    obstacles.map((seg) => ({ a: { x: originX + seg.a.xIn, y: originY + seg.a.yIn }, b: { x: originX + seg.b.xIn, y: originY + seg.b.yIn } })),
    bounds,
    planText.map((box) => ({ left: originX + box.x0, top: originY + box.y0, right: originX + box.x1, bottom: originY + box.y1, ...(box.own ? { own: true } : {}) })),
  );
  return items.map((item, index) => {
    const place = places[index]!;
    const sizeIn = item.sizePt / 72;
    const r = item.w / 2;
    return {
      device: item.device,
      xIn: item.cx + place.dx - r,
      baselineIn: item.cy + place.dy + sizeIn * 0.3,
      sizePt: item.sizePt,
      box: { left: place.dx - r, top: place.dy - r, right: place.dx + r, bottom: place.dy + r },
      ...(place.leader ? { leader: place.leader } : {}),
    };
  });
}

/** Rounding for a kept spot: a ten-thousandth of an inch, so the next layout lands on it exactly. */
const KEPT_IN = 1e4;

/** The spot the last layout kept, while the glyph and bubble are still the sizes it was set for. */
function keptOf(item: TagItem): { kept?: { dxIn: number; dyIn: number } } {
  const kept = item.device.tagKept;
  if (!kept) return {};
  const p = item.device.placement;
  const same = (a: number, b: number): boolean => Math.abs(a - b) < 1 / KEPT_IN;
  return same(kept.wIn, p.widthIn) && same(kept.hIn, p.heightIn) && same(kept.rIn, item.w / 2) ? { kept: { dxIn: kept.dxIn, dyIn: kept.dyIn } } : {};
}

/**
 * The bubble spots to keep for next time: each split bubble on the Sheet whose
 * kept spot is missing or differs from where it is laid now. Hand-set tags
 * are his (tagAt) and are left out. Empty for name tags.
 */
export function tagSpotsToKeep(document: TagDocument, sheet: Sheet, planText?: readonly PlanTextBox[]): Map<string, DeviceTagKept> {
  const out = new Map<string, DeviceTagKept>();
  const byId = new Map(document.devices.map((device) => [device.id, device]));
  for (const [id, tag] of paperTagsFor(document, sheet, planText)) {
    const device = byId.get(id);
    if (!tag.bubbleIn || !device || device.tagAt || device.placement.kind !== "placed") continue;
    const at = (n: number): number => Math.round(n * KEPT_IN) / KEPT_IN;
    const r = (tag.box.right - tag.box.left) / 2;
    const next: DeviceTagKept = { dxIn: at(tag.box.left + r), dyIn: at(tag.box.top + r), wIn: at(device.placement.widthIn), hIn: at(device.placement.heightIn), rIn: at(r) };
    const was = device.tagKept;
    if (was && was.dxIn === next.dxIn && was.dyIn === next.dyIn && was.wIn === next.wIn && was.hIn === next.hIn && was.rIn === next.rIn) continue;
    out.set(id, next);
  }
  return out;
}

/** The symbol's printed outline, for a leader to end on (glyph-reach.ts). */
function edgeOf(host: SymbolHost | undefined, device: Placed): { edge?: (cos: number, sin: number) => number | undefined } {
  const drawn = host ? drawnSymbol(host, device) : null;
  if (!drawn) return {};
  const { widthIn, heightIn } = device.placement;
  return { edge: (cos, sin) => glyphReachIn(drawn.key, widthIn, heightIn, cos, sin, drawn.turnDeg, drawn.style) };
}

function symbolHostOf(document: { readonly stencil?: Stencil; readonly typicals?: SymbolHost["typicals"]; readonly lineSymbols?: true; readonly symbolStyles?: SymbolHost["symbolStyles"] }): SymbolHost | undefined {
  return document.stencil ? { stencil: document.stencil, ...(document.typicals ? { typicals: document.typicals } : {}), ...(document.lineSymbols ? { lineSymbols: true as const } : {}), ...(document.symbolStyles ? { symbolStyles: document.symbolStyles } : {}) } : undefined;
}

function aimOf(aims: ReadonlyMap<string, ConeAim> | undefined, id: string): { aim?: ConeAim } {
  const aim = aims?.get(id);
  return aim ? { aim } : {};
}

/** The frame's clear box a tag must print inside, offset like the tags. */
function tagBounds(sheet: Sheet, originX: number, originY: number): { left: number; top: number; right: number; bottom: number } {
  const clip = frameOf(sheet);
  return { left: originX + clip.x, top: originY + clip.y, right: originX + clip.x + clip.w, bottom: originY + clip.y + clip.h };
}

/** A dragged tag's spot, from its Device's center in paper inches, and its leader there (none when it touches). */
export type TagDrop = { readonly at: { readonly dxIn: number; readonly dyIn: number }; readonly leader?: BubbleLeader };

/**
 * Where a tag dragged to `at` lands. A leader shows once a tag stands clear of
 * its symbol, so one let go just off it looked loose and kept a short leader
 * (Isaiah, 2026-11-03: "when I move it back close, the leader line just
 * stays"). Inside a pull of half a bubble width (a name tag: two line heights) the
 * tag sits back against its symbol at the usual gap and the leader goes, the
 * way a Visio shape snaps to another within its snap strength. Further out it
 * stays where it was let go, with its leader.
 */
/**
 * How close a dragged tag must come to settle against its symbol: bubble widths, and name tag line heights.
 * Half a bubble width: at a whole one, no hand-set bubble could stand closer than 0.36 in on 11x17, so a short
 * pin always printed against its symbol whatever number was typed (Kent Place, YMCA, look pass 5).
 */
export const TAG_SNAP_BUBBLES = 0.5;
export const TAG_SNAP_LINES = 2;

export function tagDropFor(document: TagDocument, sheet: Sheet, deviceId: string, at: { dxIn: number; dyIn: number; exact?: true; knee?: { dxIn: number; dyIn: number } }): TagDrop | null {
  const devices = shownDevices(document, sheet);
  const device = devices.find((item) => item.id === deviceId);
  if (!device) return null;
  const { widthIn: w, heightIn: h } = device.placement;
  const bubbleIn = sheetBubbleIn(document, devices);
  if (bubbleIn) {
    const r = bubbleIn / 2;
    const { edge } = edgeOf(symbolHostOf(document), device);
    const spot = settledBubbleSpot(w, h, at, r, edge);
    const bent = at.knee && spot === at ? kneeLeader({ w, h, ...(edge ? { edge } : {}) }, spot.dxIn, spot.dyIn, r, at.knee) : undefined;
    const leader = bent ?? bubbleLeader(w, h, spot.dxIn, spot.dyIn, r, edge);
    return { at: spot, ...(leader ? { leader } : {}) };
  }
  const tw = tagWidthIn(device.name, tagSizePt(document.tagSizePt));
  const th = (tagSizePt(document.tagSizePt) / 72) * TAG_LINE_RATIO;
  const gapX = Math.abs(at.dxIn) - tw / 2 - w / 2;
  const gapY = Math.abs(at.dyIn) - th / 2 - h / 2;
  let spot = { dxIn: at.dxIn, dyIn: at.dyIn };
  if (Math.max(gapX, gapY) < TAG_SNAP_LINES * th) {
    // Back against its symbol along the line from the symbol's middle, as a
    // bubble is: the tag slides in (or out) until one side touches at the
    // usual gap. Picking the nearer side and squaring onto it made the tag
    // leap as the pointer crossed a corner's diagonal: 34 px back, then 44
    // forward, in three frames of one drag (drag trace, 2026-11-09). Along
    // the ray both sides agree on the diagonal, so it never leaps there.
    const kx = w / 2 + tw / 2 + BUBBLE_GAP_IN;
    const ky = h / 2 + th / 2 + BUBBLE_GAP_IN;
    const ax = Math.abs(at.dxIn);
    const ay = Math.abs(at.dyIn);
    if (ax < 1e-6 && ay < 1e-6) {
      // Let go right on the symbol: under it, where a name tag first sits.
      spot = { dxIn: 0, dyIn: ky };
    } else {
      // The tag touches when it is kx away sideways or ky away up or down, whichever the ray meets first from outside.
      const s = Math.min(ax > 1e-6 ? kx / ax : Infinity, ay > 1e-6 ? ky / ay : Infinity);
      spot = { dxIn: at.dxIn * s, dyIn: at.dyIn * s };
    }
    spot = { dxIn: round3(spot.dxIn), dyIn: round3(spot.dyIn) };
  }
  const placed = pinnedTag({ device: { ...device, tagAt: spot }, cx: 0, cy: 0, sizePt: tagSizePt(document.tagSizePt), w: tw, h: th });
  return { at: spot, ...(placed.leader ? { leader: placed.leader } : {}) };
}

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/**
 * A hand-set bubble spot, settled: inside a pull of half a bubble width of its
 * symbol it sits against the symbol, on the side he left it. The drop does
 * this (tagDropFor), and the layout does it again, so a tag he set by its
 * symbol stays by it when the job's ring changes size and does not grow a
 * stub of a leader.
 */
function settledBubbleSpot(w: number, h: number, at: { dxIn: number; dyIn: number; exact?: true }, r: number, edge?: (cos: number, sin: number) => number | undefined): { dxIn: number; dyIn: number } {
  let dist = Math.hypot(at.dxIn, at.dyIn);
  // Let go right on the symbol: it goes back up, Schneider's first choice.
  const cos = dist > 1e-6 ? at.dxIn / dist : 0;
  const sin = dist > 1e-6 ? at.dyIn / dist : -1;
  const outline = edge?.(cos, sin) ?? edgeReach(w, h, cos, sin);
  if (dist - r - outline >= TAG_SNAP_BUBBLES * r * 2) return at;
  // A typed offset is drawn as typed once the bubble clears its symbol (St Leos round 2: 0.95,0 printed at 0.6, so
  // clearing two walls took three tries). On the symbol it still settles against it.
  if (at.exact && dist - r - outline >= 0) return at;
  dist = outline + r + BUBBLE_GAP_IN;
  return { dxIn: round3(cos * dist), dyIn: round3(sin * dist) };
}

const tagCache = new WeakMap<Sheet, { devices: readonly Device[]; pt: number; key: unknown[]; tags: Map<string, PaperTag> }>();

/**
 * The Devices this Sheet draws, on visible Layers, each where its glyph is
 * drawn: two on one spot sit side by side, so both symbols show (device-fan.ts).
 */
export function shownDevices(document: { readonly devices: readonly Device[] }, sheet: Sheet): Placed[] {
  const shifts = fanShifts(document.devices, sheet.id);
  return placedDevicesOnSheet(document.devices, sheet.id)
    .filter((device): device is Placed => device.placement.kind === "placed" && !isDeviceHidden(sheet.layerStates, device))
    .map((device) => drawnAt(device, shifts));
}

/**
 * The words a bubble keeps off: the plan's own, plus the door numbers and
 * room labels Plot prints there itself, so a bubble never sits on a door's
 * pill (fidelity audit 2) or a room's name.
 */
export function wordsToKeepClear(sheet: Sheet, planText: readonly PlanTextBox[] = [], devices: readonly Device[] = []): PlanTextBox[] {
  const out: PlanTextBox[] = [...planText, ...annotationWords(sheet, devices, planText)];
  if (!sheet.shapes.some((shape) => shape.geom.kind === "wall" || shape.geom.kind === "zone")) return out;
  const scene = wallScene(sheet, wordsAndGlyphs(sheet, planText, devices));
  for (const opening of scene.openings) {
    const tag = opening.tag;
    if (!tag || isLayerHidden(sheet.layerStates, LAYER_WALLS)) continue;
    out.push({ text: tag.text, own: true, x0: tag.at.xIn - tag.widthIn / 2, y0: tag.at.yIn - tag.heightIn / 2, x1: tag.at.xIn + tag.widthIn / 2, y1: tag.at.yIn + tag.heightIn / 2 });
  }
  for (const zone of scene.zones) {
    if (zone.hidden) continue;
    for (const line of zoneTagLines(zone)) {
      if (!line.text) continue;
      const w = tagWidthIn(line.text, line.pt);
      const h = line.pt / 72;
      out.push({ text: line.text, own: true, x0: zone.at.xIn - w / 2, y0: zone.at.yIn + line.dyIn - h, x1: zone.at.xIn + w / 2, y1: zone.at.yIn + line.dyIn + h * 0.25 });
    }
  }
  return out;
}

/**
 * The words Plot prints over the plan on its own: keyed note ovals, a
 * route's size and closet, and match line labels (fidelity audit 3: a
 * bubble covered a conduit's size and a marker covered a bubble's codes).
 */
function annotationWords(sheet: Sheet, devices: readonly Device[], planText: readonly PlanTextBox[] = []): PlanTextBox[] {
  const out: PlanTextBox[] = [];
  for (const marker of sheet.markers) {
    if (isLayerHidden(sheet.layerStates, marker.layerId)) continue;
    const oval = markerOval(marker.xIn, marker.yIn);
    out.push({ text: markerText(printedMarkerNumber(sheet.notes, marker)), own: true, x0: oval.cx - oval.rx, y0: oval.cy - oval.ry, x1: oval.cx + oval.rx, y1: oval.cy + oval.ry });
  }
  if (sheet.pathways?.some((pathway) => !isLayerHidden(sheet.layerStates, pathway.layerId))) {
    for (const drawing of pathwayScene(sheet, devices, undefined, planText)) {
      for (const label of drawing.labels) {
        const h = label.sizePt / 72;
        out.push({ text: label.text, own: true, x0: label.xIn, y0: label.yIn - h, x1: label.xIn + tagWidthIn(label.text, label.sizePt), y1: label.yIn + h * 0.25 });
      }
    }
  }
  // A Text box or Callout he placed (a closet's tag, "IDF (Electric Room 144)"): a
  // tag keeps off its words as it keeps off a match label (Davion gap 16: the
  // closet tag covered the bubbles round it).
  for (const shape of sheet.shapes) {
    const g = shape.geom;
    if ((g.kind !== "text" && g.kind !== "callout") || (g.kind === "text" && g.face) || !g.text.trim() || isLayerHidden(sheet.layerStates, shape.layerId)) continue;
    out.push({ text: g.text, own: true, x0: g.origin.xIn, y0: g.origin.yIn, x1: g.origin.xIn + g.widthIn, y1: g.origin.yIn + g.heightIn });
  }
  // The General Notes' words (Davion gap 9): the notes print on white over the
  // plan (print-notes.ts), so a bubble under them would be lost. Paper inches to Viewport inches.
  const notes = sheet.notes ? notesFrameAsPrinted(sheet, (text) => text) : null;
  const notesBox = notes && !isLayerHidden(sheet.layerStates, notes.layerId) ? notesBackingBox(notes) : null;
  if (notesBox) {
    const view = viewportBoxInches(sheet);
    out.push({ text: "Notes", own: true, x0: notesBox.xIn - view.x, y0: notesBox.yIn - view.y, x1: notesBox.xIn - view.x + notesBox.widthIn, y1: notesBox.yIn - view.y + notesBox.heightIn });
  }
  for (const shape of sheet.shapes) {
    if (shape.geom.kind !== "matchline" || isLayerHidden(sheet.layerStates, shape.layerId)) continue;
    const text = matchLineText(shape.geom.targetSheetId, () => true);
    const label = printedMatchLabel(shape.geom.a, shape.geom.b, shape.stroke.weightIn, text, deviceBlocks(shownDevices({ devices }, sheet), sheet.id));
    if (!label) continue;
    const box = matchLabelBox(label);
    out.push({ text, own: true, x0: box.left, y0: box.top, x1: box.right, y1: box.bottom });
  }
  // A view's callout on the main plan (view-callout.ts): its box or cloud line is Plot's own ink, so a
  // bubble sits inside it or outside it, never across it (Englewood B02's cloud through C-1-29's bubble).
  for (const plan of sheet.enlargedPlans ?? []) {
    if (!plan.callout) continue;
    const crop = enlargedCrop(sheet, plan);
    const pad = CALLOUT_LINE_CLEAR_IN;
    const [x0, y0, x1, y1] = [crop.xIn, crop.yIn, crop.xIn + crop.widthIn, crop.yIn + crop.heightIn];
    for (const [a, b, c, d] of [[x0, y0, x1, y0], [x0, y1, x1, y1], [x0, y0, x0, y1], [x1, y0, x1, y1]] as const) {
      out.push({ text: "callout", own: true, x0: a - pad, y0: b - pad, x1: c + pad, y1: d + pad });
    }
  }
  return out;
}

/** The paper a bubble keeps clear each side of a view callout's line: a cloud's arcs bulge about this far. */
const CALLOUT_LINE_CLEAR_IN = 0.06;

/**
 * The bubbles larger than the Sheet's: a long tag's own ring, by Device id
 * (tag-bubble.ts `bubbleOwnDiameterIn`, UI audit 22).
 */
export function ownBubblesIn(document: TagDocument, devices: readonly Device[], bubbleIn: number | undefined): ReadonlyMap<string, number> {
  // Every bubble on a Sheet is one size, as Schneider's are: a long tag sets its
  // words smaller (bubbleWordsIn) instead of growing a ring of its own. Isaiah,
  // 2026-10-20: "some tags are bigger than others for some reason".
  void document;
  void devices;
  void bubbleIn;
  return new Map<string, number>();
}

/** The Devices that print a tag: a door's contact and REX and closet gear print as bare symbols (tagsOnPlan). */
export function taggedDevices<T extends Device>(document: TagDocument, devices: readonly T[]): T[] {
  const bubbles = bubblesOn(document);
  const tagged = devices.filter((device) => tagsOnPlan(document, device, bubbles));
  if (!("stencil" in document)) return tagged;
  // Like gear stacked at one closet prints one run of tags under its one symbol, not a bubble each (head-end-stack.ts).
  const placed = devices.filter((device): device is T & Placed => device.placement.kind === "placed");
  const stacked = new Set(headEndStacks(document as Parameters<typeof headEndStacks>[0], placed).flatMap((stack) => [stack.lead.id, ...stack.rest.map((device) => device.id)]));
  return stacked.size > 0 ? tagged.filter((device) => !stacked.has(device.id)) : tagged;
}

/** A stack's run of tags under its symbol (head-end-stack.ts): bubbles keep off it too. */
function stackLabelBoxes(document: TagDocument, shown: readonly Placed[]): PlanTextBox[] {
  if (!("stencil" in document)) return [];
  const sizePt = stackLabelPt(tagSizePt(document.tagSizePt));
  return headEndStacks(document as Parameters<typeof headEndStacks>[0], shown).map((stack) => {
    const p = stack.lead.placement;
    const half = widthOf(stack.label, sizePt, false) / 2;
    const top = p.yIn + p.heightIn / 2;
    return { text: stack.label, own: true, x0: p.xIn - half, y0: top, x1: p.xIn + half, y1: top + (sizePt / 72) * 1.3 };
  });
}

/** The symbols that print with no tag: a bubble keeps off them as it keeps off Plot's own words. */
function bareSymbols(shown: readonly Placed[], tagged: readonly Placed[]): PlanTextBox[] {
  if (shown.length === tagged.length) return [];
  const keep = new Set(tagged);
  return shown
    .filter((device) => !keep.has(device))
    .map((device) => {
      const p = device.placement;
      return { text: device.name, own: true, x0: p.xIn - p.widthIn / 2, y0: p.yIn - p.heightIn / 2, x1: p.xIn + p.widthIn / 2, y1: p.yIn + p.heightIn / 2 };
    });
}

/** The diameter every bubble in the job shares, or undefined for plain name tags. */
export function sheetBubbleIn(document: TagDocument, devices: readonly Device[]): number | undefined {
  void devices;
  if (!bubblesOn(document)) return undefined;
  return bubbleDiameterIn(tagSizePt(document.tagSizePt), tagFitOf(document));
}

/** The size this Sheet's bubble words print at (tag-bubble.ts `sheetWordPt`); `devices` are its tagged Devices. */
export function sheetBubbleWordPt(document: TagDocument, devices: readonly Device[], bubbleIn: number): number {
  return sheetWordPt(devices.map((device) => bubbleWordsOf(document, device)), bubbleIn, tagSizePt(document.tagSizePt));
}

/**
 * A plan is crowded when, at Schneider's usual ring, this share of its bubbles
 * cannot sit by their symbols and need a leader back. SE-011's plans have
 * none; the leaders start on Galaxy's crowded Level 1, drawn at the small ring.
 * One in ten read too soon: Hillsdale B01 (9 of 74 led in this clean layout, 4 as
 * printed) went to the small ring and 4.8 pt words with room to spare (fourth look pass).
 */
const CROWDED_SHARE = 0.15;
/** Fewer led bubbles than this never make a plan crowded: three tags round one door are not a crowd. */
const CROWDED_LEAST = 4;
const crowdCache = new Map<string, { key: string; crowded: boolean }>();
/**
 * The ring size held through a frame of a drag or a nudge, as it stood at the press. Counting the
 * crowd lays every bubble out a second time (4 ms of each frame with 79 Devices on a plan), and a
 * ring that changed size under the hand would jump every tag on the Sheet. The paint at the
 * release or the rest counts again.
 */
let heldFit: TagFit | null = null;
export function holdTagFit(fit: TagFit | null): void {
  heldFit = fit;
}
const fitCache = new WeakMap<readonly Device[], { key: unknown[]; fit: TagFit }>();

/**
 * The job's ring size (tag-bubble.ts `TagFit`): his pick, or on Auto the small
 * ring when any plan is crowded at the usual ring. Scale alone no longer picks
 * it: Hillsdale, Englewood, Maria Varisco and Somerset printed 4.4 to 5.2 pt
 * words in 0.3 in rings on plans with room for SE-011's 5.9 pt in 0.39 in
 * (third look pass, Nov 9). One size through the set, as Schneider's sets and System
 * Surveyor's surveys have, so a paging plan's bubbles match the security
 * plan's. The answer reads only the frames and where the symbols sit,
 * never the kept spots, the plan's words or the zoom, so it changes only when
 * a Device is added, moved or removed or a plan is rescaled.
 */
export function tagFitOf(document: TagDocument): TagFit {
  if (document.tagFit && document.tagFit !== "auto") return document.tagFit;
  if (!document.sections || !bubblesOn(document)) return "regular";
  if (heldFit) return heldFit;
  const key = [document.sections, document.tagSizePt, document.tagStyle, document.typicals, document.cableTypes, document.stencil];
  const cached = fitCache.get(document.devices);
  if (cached && cached.key.every((item, index) => item === key[index])) return cached.fit;
  const regular = bubbleDiameterIn(tagSizePt(document.tagSizePt));
  let crowded = false;
  for (const sheet of allSheets({ sections: document.sections })) {
    if (sheet.kind !== "plan") continue;
    const tagged = shownDevices(document, sheet).filter((device) => tagsOnPlan(document, device, true));
    if (tagged.length >= CROWDED_LEAST && planIsCrowded(sheet, tagged, regular)) {
      crowded = true;
      break;
    }
  }
  const fit: TagFit = crowded ? "compact" : "regular";
  fitCache.set(document.devices, { key, fit });
  return fit;
}

function planIsCrowded(sheet: Sheet, tagged: readonly Placed[], diameterIn: number): boolean {
  const bounds = tagBounds(sheet, 0, 0);
  const at = (n: number): number => Math.round(n * 1000);
  const key = `${diameterIn}|${at(bounds.left)},${at(bounds.top)},${at(bounds.right)},${at(bounds.bottom)}|` + tagged.map((d) => `${at(d.placement.xIn)},${at(d.placement.yIn)},${at(d.placement.widthIn)},${at(d.placement.heightIn)}`).join(";");
  const cached = crowdCache.get(sheet.id);
  if (cached && cached.key === key) return cached.crowded;
  const places = placeBubbles(tagged.map((d) => ({ cx: d.placement.xIn, cy: d.placement.yIn, w: d.placement.widthIn, h: d.placement.heightIn })), diameterIn, [], bounds, []);
  const led = places.filter((place) => place.leader).length;
  const crowded = led >= CROWDED_LEAST && led >= tagged.length * CROWDED_SHARE;
  crowdCache.set(sheet.id, { key, crowded });
  return crowded;
}

/** The on-plan legend's box (plan-legend.ts), as words of Plot's own: a bubble never sits on it. */
function planLegendBox(document: TagDocument, sheet: Sheet): PlanTextBox[] {
  // The camera count box and the Removed box too (plan-boxes.ts).
  const box = planLegendOn(sheet) ? planLegend(document as unknown as FrontHost, sheet)?.box : undefined;
  const boxes = planBoxes(document as unknown as FrontHost, sheet).map((one) => ({ text: one.layerId, own: true, x0: one.box.x, y0: one.box.y, x1: one.box.x + one.box.w, y1: one.box.y + one.box.h }));
  return [...(box ? [{ text: "LEGEND", own: true, x0: box.x, y0: box.y, x1: box.x + box.w, y1: box.y + box.h }] : []), ...boxes];
}

/**
 * One Sheet's tag layout held through the frames of a nudge. A tag's spot is kept from its symbol,
 * so a held layout rides with the Devices as the marks of a drag do; laying every bubble out again
 * was 5 ms of each press with 79 Devices on a plan. The paint at the rest lays them out afresh.
 */
let heldTags: { sheetId: string; tags: ReadonlyMap<string, PaperTag> } | null = null;
export function holdPaperTags(held: { sheetId: string; tags: ReadonlyMap<string, PaperTag> } | null): void {
  heldTags = held;
}

/**
 * The desk's tag layout: the same paper-inch answer the PDF prints, keyed by
 * Device id. Worked out once per change to the Sheet or the Devices, never per
 * zoom or selection, so a tag never jumps sides while he works.
 */
export function paperTagsFor(document: TagDocument, sheet: Sheet, planText?: readonly PlanTextBox[]): ReadonlyMap<string, PaperTag> {
  if (heldTags && heldTags.sheetId === sheet.id) return heldTags.tags;
  const pt = tagSizePt(document.tagSizePt);
  const cached = tagCache.get(sheet);
  // The plan's words land a moment after the Sheet opens; then the tags lay out again.
  const key = [document.typicals, document.cableTypes, document.tagStyle, planText, document.stencil, document.lineSymbols, document.symbolStyles, tagFitOf(document)];
  if (cached && cached.devices === document.devices && cached.pt === pt && cached.key.every((item, index) => item === key[index])) {
    return cached.tags;
  }
  const shown = shownDevices(document, sheet);
  const devices = taggedDevices(document, shown);
  const bubbleIn = sheetBubbleIn(document, devices);
  const tags = new Map<string, PaperTag>();
  if (devices.length === 0) {
    tagCache.set(sheet, { devices: document.devices, pt, key, tags });
    return tags;
  }
  for (const tag of printedTags(devices, 0, 0, tagObstacles(sheet), pt, tagBounds(sheet, 0, 0), bubbleIn, coneAims(document, sheet), [...wordsToKeepClear(sheet, planText, document.devices), ...planLegendBox(document, sheet), ...bareSymbols(shown, devices), ...stackLabelBoxes(document, shown)], symbolHostOf(document), ownBubblesIn(document, devices, bubbleIn))) {
    tags.set(tag.device.id, { box: tag.box, sizePt: tag.sizePt, ...(bubbleIn ? { bubbleIn: tag.box.right - tag.box.left } : {}), ...(tag.leader ? { leader: tag.leader } : {}) });
  }
  tagCache.set(sheet, { devices: document.devices, pt, key, tags });
  return tags;
}

/** Pairs whose printed tag boxes share space on a plan. */
export function printedTagOverlaps(document: TagDocument, sheet: Sheet, planText?: readonly PlanTextBox[]): [string, string][] {
  if (isLayerHidden(sheet.layerStates, LAYER_TAGS)) return [];
  const tags = paperTagsFor(document, sheet, planText);
  const boxes = shownDevices(document, sheet).flatMap((device) => {
    const tag = tags.get(device.id);
    if (!tag) return [];
    const { xIn, yIn } = device.placement;
    return [{
      name: device.name,
      diameter: tag.bubbleIn,
      left: xIn + tag.box.left, right: xIn + tag.box.right,
      top: yIn + tag.box.top, bottom: yIn + tag.box.bottom,
    }];
  }).sort((a, b) => a.left - b.left);
  const pairs: [string, string][] = [];
  for (const [index, a] of boxes.entries()) {
    for (let next = index + 1; next < boxes.length; next++) {
      const b = boxes[next]!;
      if (b.left >= a.right) break;
      if (a.top >= b.bottom || b.top >= a.bottom) continue;
      if (a.diameter && b.diameter) {
        const dx = (a.left + a.right - b.left - b.right) / 2;
        const dy = (a.top + a.bottom - b.top - b.bottom) / 2;
        if (Math.hypot(dx, dy) >= (a.diameter + b.diameter) / 2 - 0.002) continue;
      }
      pairs.push([a.name, b.name]);
    }
  }
  return pairs;
}

/** A Device's marks on its PDF layer, faded by its Category's and status Layers' opacity (layer-fade.ts). */
export function inDeviceLayer(page: PdfPageBuilder, device: Device, paint: () => void): void {
  page.part("device", device.id, () => page.inLayer(deviceInkLayer(device), paint, { fade: deviceFade(page.layerFades, device) }));
}

/** A Device's tag, bubble or leader: the Device's fade times the Tags Layer's. */
function inTagLayer(page: PdfPageBuilder, device: Device, paint: () => void): void {
  page.part("device", device.id, () => page.inLayer(deviceInkLayer(device), paint, { fade: tagFade(page.layerFades, device) }));
}

/** Every placed Device on a visible layer: its Block figure, then its tag. */
export function drawDevices(page: PdfPageBuilder, document: TagDocument & { stencil: Stencil; blackSymbols?: true; lineSymbols?: true }, sheet: Sheet, planText?: readonly PlanTextBox[]): void {
  const view = viewportBoxInches(sheet);
  const every = shownDevices(document, sheet);
  // Many like panels at one closet print as one symbol with their run of tags under it (head-end-stack.ts).
  const stacks = headEndStacks(document, every);
  const folded = new Set(stacks.flatMap((stack) => stack.rest.map((device) => device.id)));
  const devices = folded.size > 0 ? every.filter((device) => !folded.has(device.id)) : every;
  const caseUnderlay = planNeedsCasing(sheet, true);
  const aims = coneAims(document, sheet);
  // Keep the symbol outline clear where it crosses a cone or colored underlay.
  for (const device of devices) {
    if (caseUnderlay || aims.has(device.id)) {
      const drawn = drawnSymbol(document, device);
      const p = device.placement;
      if (drawn && !blockArt(document.stencil, device.blockId)) inDeviceLayer(page, device, () => page.raw(figureOperators(drawn.key, view.x + p.xIn, view.y + p.yIn, p.widthIn, p.heightIn, "own", drawn.turnDeg, drawn.style, {}, DEVICE_PLATE_PAD_IN)));
    }
  }
  // Each paging speaker on a pale disc of its zone's color, under its symbol, when the job shows zone colors (print-zone-colors.ts).
  const discs = zoneDiscColors(document as never);
  for (const device of devices) {
    const fill = discs.get(device.id);
    const p = device.placement;
    if (fill) page.inLayer(deviceInkLayer(device), () => page.fillRgb(fill).circleIn(view.x + p.xIn, view.y + p.yIn, Math.max(p.widthIn, p.heightIn) * ZONE_DISC_REACH, "f"));
  }
  // A relocated Device's old spot, under everything (print-device-status.ts).
  // Every mark a Device makes prints on its own Layer's PDF layer (pdf-layers.ts).
  for (const device of devices) if (device.movedFrom) inDeviceLayer(page, device, () => drawMovedFrom(page, device, view, drawnSymbol(document, device), !!document.blackSymbols));
  // A symbol moved off its real spot: the dot on the spot and its leader (`Device.spotAt`).
  for (const device of devices) if (device.spotAt) inDeviceLayer(page, device, () => drawSpotLeader(page, device, view));
  for (const device of devices) {
    const drawn = drawnSymbol(document, device);
    const p = device.placement;
    const art = blockArt(document.stencil, device.blockId);
    if (art) {
      inDeviceLayer(page, device, () => drawCustomSymbol(page, art, view.x + p.xIn, view.y + p.yIn, p.widthIn, p.heightIn, drawn?.turnDeg));
    } else if (drawn) {
      // Color by default (EDC draws on colored aerials); black only when the job asks (Isaiah, 2026-10-02).
      inDeviceLayer(page, device, () => page.raw(figureOperators(drawn.key, view.x + p.xIn, view.y + p.yIn, p.widthIn, p.heightIn, document.blackSymbols ? "black" : "own", drawn.turnDeg, drawn.style, lookOf(device))));
    }
  }
  for (const device of devices) if (device.status) inDeviceLayer(page, device, () => drawStatusMark(page, device, view));
  for (const device of devices) if (device.fields?.spot) inDeviceLayer(page, device, () => drawSpotMark(page, device, view));
  // The Tags Layer off: the symbols print, their names, bubbles, leaders and stack labels do not.
  if (isLayerHidden(sheet.layerStates, LAYER_TAGS)) return;
  for (const stack of stacks) {
    const p = stack.lead.placement;
    const sizePt = stackLabelPt(tagSizePt(document.tagSizePt));
    const wide = widthOf(stack.label, sizePt, false);
    inTagLayer(page, stack.lead, () => page.haloTextIn({ xIn: view.x + p.xIn - wide / 2, yIn: view.y + p.yIn + p.heightIn / 2 + (sizePt / 72) * 0.95, text: stack.label, sizePt, color: tagInk(stack.lead), halo: TAG_HALO, font: TAG_FONT }));
  }
  // From every Device, so a stack's lead is seen with its stack and prints no bubble of its own.
  const tagged = taggedDevices(document, every);
  const bubbleIn = sheetBubbleIn(document, tagged);
  const tags = printedTags(tagged, view.x, view.y, tagObstacles(sheet), document.tagSizePt, tagBounds(sheet, view.x, view.y), bubbleIn, aims, [...wordsToKeepClear(sheet, planText, document.devices), ...planLegendBox(document, sheet), ...bareSymbols(devices, tagged), ...stackLabelBoxes(document, every)], symbolHostOf(document), ownBubblesIn(document, tagged, bubbleIn));
  drawLeaders(page, tags, view.x, view.y, bubbleIn ? BUBBLE_STROKE_IN : LEADER_STROKE_IN);
  if (bubbleIn) {
    const wordPt = sheetBubbleWordPt(document, tagged, bubbleIn);
    for (const tag of tags) inTagLayer(page, tag.device, () => drawBubble(page, document, tag, tag.box.right - tag.box.left, view.y, wordPt));
    return;
  }
  for (const tag of tags) {
    inTagLayer(page, tag.device, () => page.haloTextIn({
      xIn: tag.xIn,
      yIn: tag.baselineIn,
      text: tag.device.name,
      sizePt: tag.sizePt,
      color: tagInk(tag.device),
      halo: TAG_HALO,
      font: TAG_FONT,
      charSpacingPt: tagCharSpacingPt(tag.device.name, tag.sizePt),
    }));
  }
}

/**
 * A name tag's leader on paper. A bubble's leader, the line Schneider runs
 * from a symbol to its moved bubble, prints at the ring's weight (BUBBLE_STROKE_IN).
 */
export const LEADER_STROKE_IN = 0.006;

function drawLeaders(page: PdfPageBuilder, tags: readonly PrintedTag[], originX: number, originY: number, widthIn: number): void {
  const led = tags.filter((tag) => tag.leader);
  if (led.length === 0) return;
  page.lineWidthIn(widthIn);
  for (const tag of led) {
    page.strokeRgb(tagInk(tag.device));
    const p = tag.device.placement;
    // A leader bent round Plot's own words prints as its two pieces (bubble-place.ts).
    const pieces = leaderPieces(originX + p.xIn, originY + p.yIn, tag.leader!);
    inTagLayer(page, tag.device, () => {
      for (const seg of pieces) page.lineIn(seg.a.x, seg.a.y, seg.b.x, seg.b.y);
    });
  }
}

/**
 * One split bubble on paper: a white disc (it keeps the words legible on a
 * dark aerial, as the halo does for a plain tag), the ring, the cross line,
 * the half line, then the three words centered in their parts, in Arial
 * Narrow. The disc is their halo, so they print as plain text.
 */
function drawBubble(page: PdfPageBuilder, document: TagDocument, tag: PrintedTag, diameterIn: number, originY: number, wordPt: number): void {
  const r = diameterIn / 2;
  const cx = tag.xIn + r;
  const centerY = originY + tag.device.placement.yIn + tag.box.top + r;
  const text = bubbleWordsIn(bubbleWordsOf(document, tag.device), diameterIn, tag.sizePt, wordPt);
  const layout = bubbleLayout(diameterIn, text.sizePt ?? tag.sizePt, Boolean(text.nameOnly), text);
  const ink = tagInk(tag.device);
  page.fillRgb(TAG_HALO).strokeRgb(ink).lineWidthIn(BUBBLE_STROKE_IN).circleIn(cx, centerY, r - BUBBLE_STROKE_IN / 2, "b");
  if (!text.nameOnly) {
    page.lineIn(cx - r + BUBBLE_STROKE_IN / 2, centerY, cx + r - BUBBLE_STROKE_IN / 2, centerY);
    const hx = layout.halfLineDx;
    const reach = r - BUBBLE_STROKE_IN / 2;
    if (hx !== null) page.lineIn(cx + hx, centerY, cx + hx, centerY + Math.sqrt(Math.max(0, reach * reach - hx * hx)));
  }
  const word = (value: string, at: { dx: number; dy: number; sizePt: number }, press = 1): void => {
    if (!value) return;
    page.textIn({
      ...(press < 1 ? { widthScale: press * 100 } : {}),
      xIn: cx + at.dx - (bubbleWordWidthIn(value, at.sizePt) * press) / 2,
      yIn: centerY + at.dy + (at.sizePt / 72) * 0.36,
      text: value,
      sizePt: at.sizePt,
      color: ink,
      font: BUBBLE_FONT,
      strokePt: BUBBLE_WORD_STROKE_PT,
    });
  };
  word(text.name, layout.name, text.squeeze?.name);
  word(text.cable, layout.cable, text.squeeze?.cable);
  word(text.typical, layout.typical, text.squeeze?.typical);
}
