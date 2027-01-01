import { keptList } from "./job-key.ts";
import { flipMode, marqueeMode, type MarqueeMode } from "./drawing-geometry.ts";
import { boxCorners, shapeTouchesRing } from "./shape-outline.ts";
import { isDeviceHidden, isDeviceLocked, isLayerHidden, isLayerLocked, type Layer } from "./layers.ts";
import {
  boxContains,
  boxFullyInside,
  boxesOverlap,
  deviceBox,
  markerBox,
  normalizeBox,
  shapeBox,
  shapeHitsPoint,
  type Box,
  type Shape,
} from "./shapes.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { symbolPlacement, type Device } from "./device.ts";
import { polylineToBox } from "./pathways.ts";
import { emptySelection, findMarker, findNote, type Marker, type PlotSelection } from "./notes.ts";

export type PickKind = "device" | "shape" | "note" | "marker" | "pathway";

export type PickItem = {
  readonly kind: PickKind;
  readonly id: string;
};

export type Group = {
  readonly id: string;
  readonly sheetId: string;
  readonly members: readonly PickItem[];
};

export type Point = {
  readonly xIn: number;
  readonly yIn: number;
};

export function samePick(left: PickItem, right: PickItem): boolean {
  return left.kind === right.kind && left.id === right.id;
}

export function uniquePicks(items: readonly PickItem[]): PickItem[] {
  const seen = new Set<string>();
  const next: PickItem[] = [];
  for (const item of items) {
    const key = `${item.kind}:${item.id}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    next.push(item);
  }
  return next;
}

export function selectionItems(selection: PlotSelection): PickItem[] {
  if (selection.kind === "none") {
    return [];
  }
  if (selection.kind === "note") {
    return [{ kind: "note", id: selection.noteId }];
  }
  if (selection.kind === "marker") {
    return [{ kind: "marker", id: selection.markerId }];
  }
  return [...selection.items];
}

export function selectionSheetId(selection: PlotSelection): string | null {
  return selection.kind === "none" ? null : selection.sheetId;
}

export function selectionOfItems(sheetId: string, items: readonly PickItem[]): PlotSelection {
  if (items.length === 0) {
    return emptySelection();
  }
  if (items.length === 1 && items[0]?.kind === "note") {
    return { kind: "note", sheetId, noteId: items[0].id };
  }
  if (items.length === 1 && items[0]?.kind === "marker") {
    return { kind: "marker", sheetId, markerId: items[0].id };
  }
  return { kind: "pick", sheetId, items: uniquePicks(items) };
}

export function selectedDeviceIds(selection: PlotSelection): string[] {
  return selectionItems(selection)
    .filter((item) => item.kind === "device")
    .map((item) => item.id);
}

export function groupsOfSheet(groups: readonly Group[], sheetId: string): Group[] {
  return groups.filter((group) => group.sheetId === sheetId);
}

export function groupOfItem(groups: readonly Group[], item: PickItem): Group | undefined {
  return groups.find((group) => group.members.some((member) => samePick(member, item)));
}

export function expandGroups(groups: readonly Group[], items: readonly PickItem[]): PickItem[] {
  const extra: PickItem[] = [];
  for (const group of groups) {
    if (group.members.some((member) => items.some((item) => samePick(item, member)))) {
      extra.push(...group.members);
    }
  }
  return uniquePicks([...items, ...extra]);
}

/**
 * A pick inside a group: some of a group's members are picked, not all. Only
 * a member pick makes one (selectItems with `member`, Visio's click on a
 * picked group's shape); every other pick takes whole groups (expandGroups).
 * Edits then act on the picked members alone.
 */
export function isMemberPick(groups: readonly Group[], items: readonly PickItem[]): boolean {
  return groups.some((group) => {
    const inside = group.members.filter((member) => items.some((item) => samePick(item, member))).length;
    return inside > 0 && inside < group.members.length;
  });
}

function visibleOnSheet(sheet: Sheet, layerId: string): boolean {
  return !isLayerHidden(sheet.layerStates, layerId);
}

/**
 * What a box, a lasso or a fence may take: the shown things that no lock holds. One Block on a locked
 * Layer inside the box stopped the whole pick from being moved or deleted (KAL-972); the typed ALL
 * already left it out (select-fence.ts `pickAll`).
 */
export function unlockedPickables(input: { sheet: Sheet; devices: readonly Device[] }): Pickable[] {
  const held = new Set(input.devices.filter((device) => isDeviceLocked(input.sheet.layerStates, device)).map((device) => device.id));
  return pickablesOnSheet(input).filter((entry) => (entry.item.kind === "device" ? !held.has(entry.item.id) : !isLayerLocked(input.sheet.layerStates, entry.layerId)));
}

function noteLayerId(sheet: Sheet): string | null {
  return sheet.notes?.layerId ?? null;
}

/** One thing a window or crossing can pick; a route also carries its points. */
type Pickable = { item: PickItem; box: Box; layerId: string; points?: readonly Point[] };

function pointsBox(points: readonly Point[]): Box {
  const xs = points.map((p) => p.xIn);
  const ys = points.map((p) => p.yIn);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return { xIn: x0, yIn: y0, widthIn: Math.max(...xs) - x0, heightIn: Math.max(...ys) - y0 };
}

export function pickablesOnSheet(input: {
  sheet: Sheet;
  devices: readonly Device[];
}): Pickable[] {
  const found: Pickable[] = [];
  for (const device of input.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== input.sheet.id) {
      continue;
    }
    // Its status Layer hides it too: a window took a Demolition Device that was switched off.
    if (isDeviceHidden(input.sheet.layerStates, device)) {
      continue;
    }
    found.push({ item: { kind: "device", id: device.id }, box: deviceBox(symbolPlacement({ placement: device.placement, symbolAt: device.symbolAt })), layerId: device.layerId });
  }
  for (const shape of input.sheet.shapes) {
    if (!visibleOnSheet(input.sheet, shape.layerId)) {
      continue;
    }
    found.push({ item: { kind: "shape", id: shape.id }, box: shapeBox(shape), layerId: shape.layerId });
  }
  for (const pathway of input.sheet.pathways ?? []) {
    if (!visibleOnSheet(input.sheet, pathway.layerId)) {
      continue;
    }
    found.push({ item: { kind: "pathway", id: pathway.id }, box: pointsBox(pathway.points), layerId: pathway.layerId, points: pathway.points });
  }
  for (const marker of input.sheet.markers) {
    if (!visibleOnSheet(input.sheet, marker.layerId)) {
      continue;
    }
    found.push({ item: { kind: "marker", id: marker.id }, box: markerBox(marker), layerId: marker.layerId });
  }
  const notes = input.sheet.notes;
  const notesLayer = noteLayerId(input.sheet);
  if (notes && notesLayer && visibleOnSheet(input.sheet, notesLayer)) {
    const view = viewportBoxInches(input.sheet);
    const count = notes.notes.length;
    const rowHeightIn = count > 0 ? notes.heightIn / count : notes.heightIn;
    for (const [index, note] of notes.notes.entries()) {
      found.push({
        item: { kind: "note", id: note.id },
        box: {
          xIn: notes.xIn - view.x,
          yIn: notes.yIn - view.y + rowHeightIn * index,
          widthIn: notes.widthIn,
          heightIn: rowHeightIn,
        },
        layerId: notesLayer,
      });
    }
  }
  return found;
}

export function pickByWindow(input: {
  sheet: Sheet;
  devices: readonly Device[];
  groups: readonly Group[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}): PickItem[] {
  const outer = normalizeBox(input.x0, input.y0, input.x1, input.y1);
  const hits = unlockedPickables(input)
    .filter((entry) => boxFullyInside(entry.box, outer))
    .map((entry) => entry.item);
  return expandGroups(groupsOfSheet(input.groups, input.sheet.id), uniquePicks(hits));
}

export function pickByCrossing(input: {
  sheet: Sheet;
  devices: readonly Device[];
  groups: readonly Group[];
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}): PickItem[] {
  const outer = normalizeBox(input.x0, input.y0, input.x1, input.y1);
  // A route is crossed when one of its legs enters the box, and a Shape when its drawn line does, not its
  // bounds: a box drawn inside a hollow Rectangle touches nothing (Survey, marqueeSelection.js).
  const shapes = new Map(input.sheet.shapes.map((shape) => [shape.id, shape]));
  const ring = boxCorners(outer);
  const hits = unlockedPickables(input)
    .filter((entry) => {
      if (entry.points) return polylineToBox(entry.points, outer) === 0;
      if (!boxesOverlap(entry.box, outer)) return false;
      const shape = entry.item.kind === "shape" ? shapes.get(entry.item.id) : undefined;
      return !shape || shapeTouchesRing(shape, ring);
    })
    .map((entry) => entry.item);
  return expandGroups(groupsOfSheet(input.groups, input.sheet.id), uniquePicks(hits));
}

export type MarqueeModifiers = { shiftKey?: boolean; altKey?: boolean };

/**
 * Survey's rule in every app (Isaiah, 2026-12-23, KAL-989): a plain box takes
 * the place of the pick, Shift adds what it catches, and Alt takes it away.
 * A click follows the same keys (`clickWithKeys`). From 2026-10-20 to then a
 * plain box added and Shift took away, as in AutoCAD.
 */
export function combinePicks(input: {
  existing: readonly PickItem[];
  hits: readonly PickItem[];
  modifiers: MarqueeModifiers;
}): PickItem[] {
  if (input.modifiers.altKey === true) {
    return input.existing.filter((item) => !input.hits.some((hit) => samePick(hit, item)));
  }
  return input.modifiers.shiftKey === true ? uniquePicks([...input.existing, ...input.hits]) : uniquePicks(input.hits);
}

/**
 * A click with Shift or Alt held: Shift adds the thing and never drops it, Alt
 * takes it out with the rest of its group. Null when neither key is down, so
 * the click is a plain pick.
 */
export function clickWithKeys(input: { existing: readonly PickItem[]; item: PickItem; groups: readonly Group[]; keys: MarqueeModifiers }): PickItem[] | null {
  if (input.keys.altKey !== true && input.keys.shiftKey !== true) return null;
  return combinePicks({ existing: input.existing, hits: expandGroups(input.groups, [input.item]), modifiers: input.keys });
}

/** Adds one thing, or takes it back: a click while an edit command asks for objects (edit-pick.ts). */
export function togglePick(existing: readonly PickItem[], item: PickItem): PickItem[] {
  return existing.some((entry) => samePick(entry, item))
    ? existing.filter((entry) => !samePick(entry, item))
    : uniquePicks([...existing, item]);
}

/**
 * One entry point for a marquee release: the drag direction decides Window from
 * Crossing, and the modifiers decide replace from union from subtract. Spec 5.4.
 */
export function pickByMarquee(input: {
  sheet: Sheet;
  devices: readonly Device[];
  groups: readonly Group[];
  existing?: readonly PickItem[];
  modifiers?: MarqueeModifiers;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /**
   * The live view's turn, degrees clockwise. The marquee is a box on the
   * screen, so in a turned view it is a turned box on the plan: it picks
   * what looks inside it, and its drag direction is read on the screen.
   */
  turnDeg?: number;
  /** Space, tapped during the drag, swaps Window and Crossing (marquee-flip.ts). */
  flip?: boolean;
}): { mode: MarqueeMode; items: PickItem[] } {
  if (input.turnDeg && input.turnDeg % 360 !== 0) {
    const turned = turnedMarquee(input.turnDeg, { xIn: input.x0, yIn: input.y0 }, { xIn: input.x1, yIn: input.y1 });
    const mode = flipMode(turned.mode, input.flip);
    const hits = pickByTurnedBox(input, turned.quad, mode);
    return { mode, items: combinePicks({ existing: input.existing ?? [], hits, modifiers: input.modifiers ?? {} }) };
  }
  const mode = flipMode(marqueeMode(input.x0, input.x1), input.flip);
  const hits = mode === "window" ? pickByWindow(input) : pickByCrossing(input);
  return {
    mode,
    items: combinePicks({ existing: input.existing ?? [], hits, modifiers: input.modifiers ?? {} }),
  };
}

function pointInPolygon(point: Point, polygon: readonly Point[]): boolean {
  if (polygon.length < 3) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if (!a || !b) {
      continue;
    }
    const crosses = a.yIn > point.yIn !== b.yIn > point.yIn;
    if (crosses) {
      const x = ((b.xIn - a.xIn) * (point.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn;
      if (point.xIn < x) {
        inside = !inside;
      }
    }
  }
  return inside;
}

function segmentHitsBox(a: Point, b: Point, box: Box): boolean {
  if (boxContains(box, a.xIn, a.yIn) || boxContains(box, b.xIn, b.yIn)) {
    return true;
  }
  const edges: [Point, Point][] = [
    [
      { xIn: box.xIn, yIn: box.yIn },
      { xIn: box.xIn + box.widthIn, yIn: box.yIn },
    ],
    [
      { xIn: box.xIn + box.widthIn, yIn: box.yIn },
      { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn },
    ],
    [
      { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn },
      { xIn: box.xIn, yIn: box.yIn + box.heightIn },
    ],
    [
      { xIn: box.xIn, yIn: box.yIn + box.heightIn },
      { xIn: box.xIn, yIn: box.yIn },
    ],
  ];
  return edges.some(([c, d]) => segmentsIntersect(a, b, c, d));
}

function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const den = (b.xIn - a.xIn) * (d.yIn - c.yIn) - (b.yIn - a.yIn) * (d.xIn - c.xIn);
  if (Math.abs(den) < 1e-12) {
    return false;
  }
  const u = ((c.xIn - a.xIn) * (d.yIn - c.yIn) - (c.yIn - a.yIn) * (d.xIn - c.xIn)) / den;
  const v = ((c.xIn - a.xIn) * (b.yIn - a.yIn) - (c.yIn - a.yIn) * (b.xIn - a.xIn)) / den;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1;
}

function lassoTouches(box: Box, polygon: readonly Point[]): boolean {
  const corners: Point[] = [
    { xIn: box.xIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn },
    { xIn: box.xIn, yIn: box.yIn + box.heightIn },
  ];
  if (corners.some((corner) => pointInPolygon(corner, polygon))) {
    return true;
  }
  if (polygon.some((point) => boxContains(box, point.xIn, point.yIn))) {
    return true;
  }
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    if (a && b && segmentHitsBox(a, b, box)) {
      return true;
    }
  }
  return false;
}

export function pickByLasso(input: {
  sheet: Sheet;
  devices: readonly Device[];
  groups: readonly Group[];
  points: readonly Point[];
}): PickItem[] {
  if (input.points.length < 3) {
    return [];
  }
  const hits = unlockedPickables(input)
    .filter((entry) => lassoTouches(entry.box, input.points))
    .map((entry) => entry.item);
  return expandGroups(groupsOfSheet(input.groups, input.sheet.id), uniquePicks(hits));
}

export function hitAt(input: {
  sheet: Sheet;
  devices: readonly Device[];
  xIn: number;
  yIn: number;
  kinds?: readonly PickKind[];
  apertureIn?: number;
}): { item: PickItem; layerId: string } | null {
  const allowed = input.kinds ? new Set(input.kinds) : null;
  const apertureIn = input.apertureIn ?? 0.1;
  const hits = pickablesOnSheet(input).filter((entry) => {
    if (allowed && !allowed.has(entry.item.kind)) {
      return false;
    }
    if (entry.item.kind === "shape") {
      const shape = input.sheet.shapes.find((item) => item.id === entry.item.id);
      if (shape) {
        return shapeHitsPoint(shape, { xIn: input.xIn, yIn: input.yIn }, apertureIn);
      }
    }
    return boxContains(entry.box, input.xIn, input.yIn);
  });
  return hits.at(-1) ? { item: hits[hits.length - 1]!.item, layerId: hits[hits.length - 1]!.layerId } : null;
}

export function assertUnlocked(input: { sheet: Sheet; layers: readonly Layer[]; layerId: string; verb: string }): void {
  if (!isLayerLocked(input.sheet.layerStates, input.layerId)) {
    return;
  }
  const name = input.layers.find((layer) => layer.id === input.layerId)?.name;
  throw new Error(name ? `The ${name} Layer is locked on this Page` : "That Layer is locked on this Page");
}

/** Marks that were one group in the app they came from. */
export type FieldMarkGroup = { readonly id: string; readonly shapeIds: readonly string[] };

/** The groups marks came in with. A file sent again adds its new marks to the group it made before. */
export function withFieldGroups(groups: readonly Group[], sheetId: string, came: readonly FieldMarkGroup[], added: readonly { readonly id: string }[]): Group[] {
  const landed = new Set(added.map((shape) => shape.id));
  return came.reduce<Group[]>((all, { id, shapeIds }) => {
    const members = shapeIds.filter((shape) => landed.has(shape)).map((shape): PickItem => ({ kind: "shape", id: shape }));
    const had = all.find((group) => group.id === id);
    if (had?.sheetId === sheetId) return all.map((group) => (group === had ? { ...group, members: uniquePicks([...group.members, ...members]) } : group));
    return members.length < 2 ? all : [...all, { id: had ? `${id}:${sheetId}` : id, sheetId, members }];
  }, [...groups]);
}

export function groupSelectionOn(input: { selection: PlotSelection; groups: readonly Group[] }): Group[] {
  const sheetId = selectionSheetId(input.selection);
  const items = uniquePicks(selectionItems(input.selection));
  if (!sheetId || items.length === 0) {
    throw new Error("Pick something before you Group");
  }
  const remaining = input.groups
    .map((group) => ({
      ...group,
      members: group.members.filter((member) => !items.some((item) => samePick(item, member))),
    }))
    .filter((group) => group.members.length > 0);
  return [
    ...remaining,
    {
      id: crypto.randomUUID(),
      sheetId,
      members: items,
    },
  ];
}

export function ungroupSelectionOn(input: { selection: PlotSelection; groups: readonly Group[] }): Group[] {
  const items = selectionItems(input.selection);
  if (items.length === 0) {
    throw new Error("Pick a Group to ungroup");
  }
  const dissolving = new Set(
    input.groups.filter((group) => group.members.some((member) => items.some((item) => samePick(item, member)))).map((group) => group.id),
  );
  if (dissolving.size === 0) {
    throw new Error("That pick is not a Group");
  }
  return input.groups.filter((group) => !dissolving.has(group.id));
}

export function pruneGroups(input: {
  groups: readonly Group[];
  devices: readonly Device[];
  sheets: readonly Sheet[];
}): Group[] {
  const deviceIds = new Set(input.devices.map((device) => device.id));
  const sheets = new Map(input.sheets.map((sheet) => [sheet.id, sheet]));
  const kept = input.groups
    .map((group) => {
      const sheet = sheets.get(group.sheetId);
      if (!sheet) {
        return { ...group, members: [] };
      }
      const shapeIds = new Set(sheet.shapes.map((shape) => shape.id));
      const noteIds = new Set(sheet.notes?.notes.map((note) => note.id) ?? []);
      const markerIds = new Set(sheet.markers.map((marker) => marker.id));
      const members = keptList(group.members, group.members.filter((member) => {
        if (member.kind === "device") {
          return deviceIds.has(member.id);
        }
        if (member.kind === "shape") {
          return shapeIds.has(member.id);
        }
        if (member.kind === "note") {
          return noteIds.has(member.id);
        }
        return markerIds.has(member.id);
      }));
      return members === group.members ? group : { ...group, members };
    })
    .filter((group) => group.members.length > 0);
  return keptList(input.groups, kept);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePickItem(value: unknown): PickItem {
  if (!isRecord(value) || typeof value.id !== "string") {
    throw new Error("An item in a Group is damaged.");
  }
  if (value.kind !== "device" && value.kind !== "shape" && value.kind !== "note" && value.kind !== "marker" && value.kind !== "pathway") {
    throw new Error("An item in a Group is damaged.");
  }
  return { kind: value.kind, id: value.id };
}

export function parseGroup(value: unknown): Group {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.sheetId !== "string" || !Array.isArray(value.members)) {
    throw new Error("A Group is damaged.");
  }
  const members = value.members.map(parsePickItem);
  if (members.length === 0) {
    throw new Error("A Group is damaged: it holds nothing.");
  }
  return { id: value.id, sheetId: value.sheetId, members };
}

export function parseGroups(value: unknown): Group[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("The Groups are damaged.");
  }
  return value.map(parseGroup);
}

export function parsePickItems(value: unknown): PickItem[] {
  if (!Array.isArray(value)) {
    throw new Error("A list of picked items is damaged.");
  }
  return value.map(parsePickItem);
}

export type { Shape };

function turnPoint(p: Point, deg: number): Point {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const n = Math.sin(a);
  return { xIn: p.xIn * c - p.yIn * n, yIn: p.xIn * n + p.yIn * c };
}

/**
 * A marquee dragged on the screen of a view turned `deg`, from plan point
 * `start` to `end`: the four plan corners of the screen box, and Window or
 * Crossing read from the drag's direction on the screen.
 */
export function turnedMarquee(deg: number, start: Point, end: Point): { mode: MarqueeMode; quad: Point[] } {
  const a = turnPoint(start, deg);
  const b = turnPoint(end, deg);
  const x0 = Math.min(a.xIn, b.xIn);
  const x1 = Math.max(a.xIn, b.xIn);
  const y0 = Math.min(a.yIn, b.yIn);
  const y1 = Math.max(a.yIn, b.yIn);
  const quad = [
    { xIn: x0, yIn: y0 },
    { xIn: x1, yIn: y0 },
    { xIn: x1, yIn: y1 },
    { xIn: x0, yIn: y1 },
  ].map((corner) => turnPoint(corner, -deg));
  return { mode: marqueeMode(a.xIn, b.xIn), quad };
}

/** What a turned marquee picks: Window wants it all inside, Crossing any touch. */
function pickByTurnedBox(input: { sheet: Sheet; devices: readonly Device[]; groups: readonly Group[] }, quad: readonly Point[], mode: MarqueeMode): PickItem[] {
  const inside = (p: Point): boolean => pointInPolygon(p, quad);
  const cornersOf = (box: Box): Point[] => [
    { xIn: box.xIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn },
    { xIn: box.xIn + box.widthIn, yIn: box.yIn + box.heightIn },
    { xIn: box.xIn, yIn: box.yIn + box.heightIn },
  ];
  const shapes = new Map(input.sheet.shapes.map((shape) => [shape.id, shape]));
  const lineTouches = (points: readonly Point[]): boolean =>
    points.some(inside) || points.some((p, i) => i > 0 && quad.some((q, j) => segmentsIntersect(points[i - 1]!, p, q, quad[(j + 1) % quad.length]!)));
  const hits = unlockedPickables(input)
    .filter((entry) => {
      if (mode === "window") return (entry.points ?? cornersOf(entry.box)).every(inside);
      if (entry.points) return lineTouches(entry.points);
      if (!lassoTouches(entry.box, quad)) return false;
      const shape = entry.item.kind === "shape" ? shapes.get(entry.item.id) : undefined;
      return !shape || shapeTouchesRing(shape, quad);
    })
    .map((entry) => entry.item);
  return expandGroups(groupsOfSheet(input.groups, input.sheet.id), uniquePicks(hits));
}
