import { MIN_TAG_PT } from "./device.ts";
import { drawCalloutOn, drawTextOn } from "./draw.ts";
import { calloutFollowing } from "./callout-bend.ts";
import { segmentsIntersect, type Point } from "./geom.ts";
import { calloutAnchor, calloutKnee, type CalloutGeom } from "./shapes.ts";
import { planAxisDeg } from "./set-schedules/route-estimate.ts";
import { closetSpotsOf, closetsOf, closetTagPoint, type Closet } from "./links/types.ts";
import { sheetAtSpot } from "./floor-areas.ts";
import { boldWidthIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PT } from "./print-text.ts";
import type { Sheet } from "./sheet.ts";
import { textBackgroundOf } from "./text-background.ts";
import { textInkBoxes, type InkBox } from "./text-ink.ts";
import { viewportBoxInches } from "./sheet.ts";
import { roomRepeatsName } from "./closet-words.ts";

/**
 * A closet's spot on the plan (first-use ruling 2026-10-03): a boxed tag,
 * "MDF (120)", that shows where the home runs go. It is a plain Text box on
 * the Sheet, so he moves it like any other; the closet remembers which one,
 * and its words follow the closet's name and room.
 *
 * Its size (ruling 2026-10-03): a room's title on the plan, 3/16 in letters
 * where the Device tags are 1/8 in. It follows the job's tag size (Project
 * panel, Tags), half again as big: 13.5 pt bold beside 9 pt tags, centered
 * in a box that just holds it, so it reads at 3/16" = 1'-0" and at 1/8".
 */

export type ClosetSpot = { readonly sheetId: string; readonly shapeId: string };

type SpotHost = { readonly closets?: readonly Closet[]; readonly sections: readonly { readonly sheets: readonly Sheet[] }[]; readonly tagSizePt?: number };

/** The closet tag's type: half again the job's tag size (9 pt tags, 13.5 pt closet tag). */
export function closetSpotPt(host: { readonly tagSizePt?: number }): number {
  return Math.round(Math.max(MIN_TAG_PT, host.tagSizePt ?? MIN_TAG_PT) * 1.5 * 100) / 100;
}

/** "MDF (120)", or "MDF" while the room is blank. */
export function closetSpotText(closet: Pick<Closet, "name" | "room">): string {
  const room = closet.room.trim();
  const name = closet.name.trim();
  // A closet named for its room prints once: "MDF", not "MDF (MDF)" (job 46 gap 4). A room that starts with the
  // name prints alone: "IDF (per design)", not "IDF (IDF (per design))" (Hawthorne Library, hub job 84 gap 3).
  if (!room || roomRepeatsName(name, room)) return closet.name;
  if (name && room.toLowerCase().startsWith(`${name.toLowerCase()} `)) return room;
  return `${closet.name} (${room})`;
}

/**
 * A riser tag on another floor of the closet's building (Mt Vernon gap 8): "RISER DOWN TO IDF 1 (108)", up when the
 * closet is on a floor above (a garage under the building).
 */
export function riserSpotText(closet: Pick<Closet, "name" | "room" | "buildingFloor">, sheet: Pick<Sheet, "buildingFloor">): string {
  return `RISER ${closet.buildingFloor > sheet.buildingFloor ? "UP" : "DOWN"} TO ${closetSpotText(closet)}`;
}

/** The words of one of the closet's tags. */
export function spotWords(closet: Closet, spot: { readonly riser?: true }, sheet: Pick<Sheet, "buildingFloor">): string {
  return spot.riser ? riserSpotText(closet, sheet) : closetSpotText(closet);
}

/** One line of the tag with its padding. */
function heightFor(sizePt: number): number {
  return Math.round(((sizePt / SHAPE_TEXT_PT) * (13 * 1.25)) / 96 * 10000) / 10000 + 0.1;
}

function widthFor(text: string, sizePt: number = SHAPE_TEXT_PT): number {
  return Math.max(0.6, boldWidthIn(text, sizePt) + SHAPE_TEXT_PAD_X_IN * 2 + 0.16);
}

/** The tag's box, inches: what `plot closet spot --at` centers on its spot. */
export function closetSpotSize(closet: Pick<Closet, "name" | "room">, sizePt: number, text: string = closetSpotText(closet)): { widthIn: number; heightIn: number } {
  return { widthIn: widthFor(text, sizePt), heightIn: heightFor(sizePt) };
}

/**
 * The Sheet with the closet's tag drawn at `at` (the plan's middle when absent), and the new Shape's id.
 * With `label`, the words stand there instead (the box's top left), a Callout whose tip is the closet's spot:
 * the middle of where the plain tag would sit, which cables still measure to. The leader bends at `knee`; with
 * none given it takes the elbow that crosses the fewest Walls (`leaderElbow`). `labelWidthIn` sets the words' box
 * narrower than one line, so a long name wraps (Hazlet's two-line tag).
 */
export function drawClosetSpot(sheet: Sheet, closet: Closet, at?: Point, sizePt: number = closetSpotPt({}), label?: Point, knee?: Point, aim?: Point, labelWidthIn?: number, text: string = closetSpotText(closet)): { sheet: Sheet; shapeId: string } {
  const widthIn = widthFor(text, sizePt);
  const heightIn = heightFor(sizePt);
  const box = viewportBoxInches(sheet);
  const origin = at ?? { xIn: box.w / 2 - widthIn / 2, yIn: box.h / 2 - heightIn / 2 };
  const drawn = label
    ? drawCalloutOn(sheet, { tip: { xIn: origin.xIn + widthIn / 2, yIn: origin.yIn + heightIn / 2 }, origin: label, widthIn: labelWidthIn ? Math.max(0.6, labelWidthIn) : widthIn, heightIn, text, background: "border", sizePt })
    : drawTextOn(sheet, { origin, widthIn, heightIn, text, background: "border", sizePt, align: "center" });
  const last = drawn.shapes.at(-1)!;
  if (last.geom.kind !== "callout") return { sheet: drawn, shapeId: last.id };
  // Bold, as the plain tag prints: a new Callout's words are a note's regular face.
  const { weight: _regular, knee: _none, ...plain } = last.geom;
  // The arrow aimed into the room: cables still measure to the spot, which a wall line can sit on (hub, 2026-11-12).
  const bold = aim ? { ...plain, tip: aim, measure: plain.tip } : plain;
  if (knee && !bendsLeader({ ...bold, knee })) throw new KneeError();
  const bend = knee ?? leaderElbow(sheet, bold);
  return { sheet: { ...drawn, shapes: [...drawn.shapes.slice(0, -1), { ...last, geom: bend ? { ...bold, knee: bend } : bold }] }, shapeId: last.id };
}

/** A bend point that would leave the leader straight. */
export class KneeError extends Error {
  constructor() {
    super("That bend point leaves the leader straight: it is on the line from the words to the closet, inside the words' box, or on the closet's spot. Give a point off that line.");
  }
}

/** Whether a Callout's bend point shows as a bend: off the straight line by more than a line's width. */
export function bendsLeader(geom: CalloutGeom): boolean {
  const knee = calloutKnee(geom);
  if (!knee) return false;
  const from = calloutAnchor(geom);
  const length = Math.hypot(geom.tip.xIn - from.xIn, geom.tip.yIn - from.yIn);
  if (length < 1e-6) return true;
  const off = Math.abs((geom.tip.xIn - from.xIn) * (from.yIn - knee.yIn) - (from.xIn - knee.xIn) * (geom.tip.yIn - from.yIn)) / length;
  return off >= 0.04;
}

/** Whether a segment touches a box. */
function segmentInBox(a: Point, b: Point, box: InkBox): boolean {
  const within = (p: Point): boolean => p.xIn > box.x0 && p.xIn < box.x1 && p.yIn > box.y0 && p.yIn < box.y1;
  if (within(a) || within(b)) return true;
  const corners: Point[] = [{ xIn: box.x0, yIn: box.y0 }, { xIn: box.x1, yIn: box.y0 }, { xIn: box.x1, yIn: box.y1 }, { xIn: box.x0, yIn: box.y1 }];
  return corners.some((corner, i) => segmentsIntersect(a, b, corner, corners[(i + 1) % 4]!) !== null);
}

/** The letters of every plain Text box on the Sheet: a room name, "STAIR". */
function roomWords(sheet: Sheet): InkBox[] {
  return sheet.shapes.flatMap((shape) => (shape.geom.kind === "text" && textBackgroundOf(shape.geom) === "none" && !shape.turnDeg ? textInkBoxes(shape.geom, true) : []));
}

/** How many Walls and room names a leader crosses on its way from the words to the tip. */
function wallsCrossed(sheet: Sheet, geom: CalloutGeom, names: readonly InkBox[] = roomWords(sheet)): number {
  const knee = calloutKnee(geom);
  const path = [calloutAnchor(geom), ...(knee ? [knee] : []), geom.tip];
  let count = 0;
  for (const shape of sheet.shapes) {
    if (shape.geom.kind !== "wall") continue;
    for (let i = 1; i < path.length; i += 1) if (segmentsIntersect(path[i - 1]!, path[i]!, shape.geom.a, shape.geom.b)) count += 1;
  }
  // A leader through a room's name reads as a strike through it (St Leos B06 "STAIR", look pass 16).
  for (const box of names) if (path.some((p, i) => i > 0 && segmentInBox(path[i - 1]!, p, box))) count += 1;
  return count;
}

/**
 * The bend a closet label's leader takes so it crosses fewer Walls and room names than a straight line would: one elbow that
 * runs along the building and then across it, or across and then along (hub, Nov 12: St Leos B06 and Avon B03
 * leaders ran straight through walls and rooms). Null when straight is as good, or the plan has no Walls or names drawn.
 */
export function leaderElbow(sheet: Sheet, geom: CalloutGeom): Point | null {
  const names = roomWords(sheet);
  if (names.length === 0 && !sheet.shapes.some((shape) => shape.geom.kind === "wall")) return null;
  const { knee: _old, ...plain } = geom;
  const straight = wallsCrossed(sheet, plain, names);
  if (straight === 0) return null;
  // Along the building's own walls: a plan drawn at an angle bends its leaders at that angle.
  const turn = (planAxisDeg(sheet) * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const mid = { xIn: geom.origin.xIn + geom.widthIn / 2, yIn: geom.origin.yIn + geom.heightIn / 2 };
  const along = (p: Point) => p.xIn * cos + p.yIn * sin;
  const across = (p: Point) => -p.xIn * sin + p.yIn * cos;
  const back = (u: number, v: number): Point => ({ xIn: Math.round((u * cos - v * sin) * 1000) / 1000, yIn: Math.round((u * sin + v * cos) * 1000) / 1000 });
  // The two plain elbows first; then the same elbows leaving the words a little off their middle, still
  // within the box's own edge, which steps the leader's long leg clear of a room name it would strike.
  const tries = [back(along(geom.tip), across(mid)), back(along(mid), across(geom.tip))];
  for (const share of [0.45, -0.45, 0.9, -0.9]) {
    // The box's half reach along and across a building that sits turned on its plan.
    const reachAlong = (Math.abs(cos) * geom.widthIn + Math.abs(sin) * geom.heightIn) / 2;
    const reachAcross = (Math.abs(sin) * geom.widthIn + Math.abs(cos) * geom.heightIn) / 2;
    tries.push(back(along(geom.tip), across(mid) + share * reachAcross), back(along(mid) + share * reachAlong, across(geom.tip)));
  }
  let best: Point | null = null;
  let least = straight;
  for (const knee of tries) {
    const bent = { ...plain, knee };
    if (!calloutKnee(bent)) continue;
    const crossed = wallsCrossed(sheet, bent, names);
    if (crossed < least) {
      least = crossed;
      best = knee;
    }
  }
  return best;
}

/** The closet tags on this Sheet that stand on a leader (Callouts). */
export function closetLeaderIds(host: SpotHost, sheetId: string): Set<string> {
  const sheet = host.sections.flatMap((section) => section.sheets).find((one) => one.id === sheetId);
  const ids = new Set(closetsOf(host).flatMap((closet) => closetSpotsOf(closet)).filter((spot) => spot.sheetId === sheetId).map((spot) => spot.shapeId));
  return new Set((sheet?.shapes ?? []).filter((shape) => ids.has(shape.id) && shape.geom.kind === "callout").map((shape) => shape.id));
}

/** `after` with each moved closet leader's tip and bend back where `before` had them: only its words moved. */
export function holdLeaderTips(before: Sheet, after: Sheet, moved: readonly string[], leaders: ReadonlySet<string>): Sheet {
  const held = moved.filter((id) => leaders.has(id));
  if (held.length === 0) return after;
  return {
    ...after,
    shapes: after.shapes.map((shape) => {
      const was = held.includes(shape.id) ? before.shapes.find((one) => one.id === shape.id) : undefined;
      if (!was || was.geom.kind !== "callout" || shape.geom.kind !== "callout") return shape;
      const { knee: _moved, measure: _spot, ...geom } = shape.geom;
      const still = { ...geom, tip: was.geom.tip, ...(was.geom.more ? { more: was.geom.more } : {}), ...(was.geom.knee ? { knee: was.geom.knee } : {}), ...(was.geom.measure ? { measure: was.geom.measure } : {}) };
      return { ...shape, geom: calloutFollowing(was.geom, still) };
    }),
  };
}

/** The Sheet without one Text box. */
export function withoutShape(sheet: Sheet, shapeId: string): Sheet {
  return sheet.shapes.some((shape) => shape.id === shapeId) ? { ...sheet, shapes: sheet.shapes.filter((shape) => shape.id !== shapeId) } : sheet;
}

/**
 * After any edit: a closet's tag reads its name and room, and a closet whose
 * tag he deleted forgets it. The same host back when nothing changed.
 */
export function closetSpotsInStep<H extends SpotHost>(host: H, before?: SpotHost): H {
  const closets = closetsOf(host);
  // A deleted closet takes its tags with it.
  const gone = before ? closetsOf(before).filter((old) => old.spot && !closets.some((item) => item.id === old.id)) : [];
  if (!closets.some((closet) => closet.spot) && gone.length === 0) return host;
  let sections = host.sections;
  for (const spot of gone.flatMap(closetSpotsOf)) {
    sections = sections.map((section) => (section.sheets.some((sheet) => sheet.id === spot.sheetId) ? { ...section, sheets: section.sheets.map((sheet) => (sheet.id === spot.sheetId ? withoutShape(sheet, spot.shapeId) : sheet)) } : section));
  }
  let nextClosets = closets;
  for (const closet of closets) {
    if (!closet.spot) continue;
    const spots = closetSpotsOf(closet);
    // A tag he deleted, or whose Sheet went, lets go of the closet; its other tags stay.
    const live = spots.filter((spot) => sections.some((section) => section.sheets.some((sheet) => sheet.id === spot.sheetId && sheet.shapes.some((shape) => shape.id === spot.shapeId && (shape.geom.kind === "text" || shape.geom.kind === "callout")))));
    if (live.length !== spots.length) {
      nextClosets = nextClosets.map((item) => {
        if (item.id !== closet.id) return item;
        const { spot: _spot, moreSpots: _more, ...rest } = item;
        return { ...rest, ...(live[0] ? { spot: live[0] } : {}), ...(live.length > 1 ? { moreSpots: live.slice(1) } : {}) };
      });
    }
    // A tag placed before tags had a size grows to the rule too; the job's tag size moves it.
    const sizePt = closetSpotPt(host);
    for (const spot of live) {
      const sheet = sections.flatMap((section) => section.sheets).find((item) => item.id === spot.sheetId)!;
      const shape = sheet.shapes.find((item) => item.id === spot.shapeId)!;
      // On a Sheet of several floors (floor-areas.ts) a riser tag reads up or down from the floor it stands on.
      const at = closetTagPoint(shape);
      const text = spotWords(closet, spot, at ? sheetAtSpot(sheet, at) : sheet);
      if ((shape.geom.kind !== "text" && shape.geom.kind !== "callout") || (shape.geom.text === text && shape.geom.sizePt === sizePt)) continue;
      const widthIn = Math.max(shape.geom.widthIn, widthFor(text, sizePt));
      const heightIn = Math.max(shape.geom.heightIn, heightFor(sizePt));
      // A plain tag grows about its middle, the spot cables and drawn routes measure to: grown from its left, a longer
      // room name moved the spot 12 ft and dropped the J-hook route it ended on (Linde Keasbey, blind test set 5 job 03
      // round 2, gap 4). A Callout's spot is its tip, which its box never moves.
      const origin = shape.geom.kind === "text" ? { xIn: shape.geom.origin.xIn - (widthIn - shape.geom.widthIn) / 2, yIn: shape.geom.origin.yIn - (heightIn - shape.geom.heightIn) / 2 } : shape.geom.origin;
      const geom = { ...shape.geom, text, sizePt, heightIn, widthIn, origin };
      const next: Sheet = { ...sheet, shapes: sheet.shapes.map((item) => (item.id === shape.id ? { ...item, geom } : item)) };
      sections = sections.map((section) => (section.sheets.includes(sheet) ? { ...section, sheets: section.sheets.map((item) => (item === sheet ? next : item)) } : section));
    }
  }
  if (sections === host.sections && nextClosets === closets) return host;
  return { ...host, sections, closets: nextClosets };
}

type XY = { readonly x: number; readonly y: number };
type PlacedSymbol = { readonly placement: { readonly kind: string; readonly sheetId?: string; readonly xIn?: number; readonly yIn?: number; readonly widthIn?: number; readonly heightIn?: number } };

/**
 * Where a closet tag centered on `center` should stand its words when a Device's symbol sits under the tag
 * (Ridgefield, hub job 111 gap 7: six labels landed on sensors and Issue only warned). Null when no symbol is
 * under it. Else the middle of the nearest clear box of the same size inside the Viewport, tried above, below,
 * right and left, then the corners, a step further out each round; null when none is clear within 4 in.
 */
export function clearClosetLabel(devices: readonly PlacedSymbol[], sheet: Sheet, center: XY, size: { readonly widthIn: number; readonly heightIn: number }): XY | null {
  const here = devices.flatMap((device) => {
    const p = device.placement;
    if (p.kind !== "placed" || p.sheetId !== sheet.id || p.xIn === undefined || p.yIn === undefined) return [];
    const w = p.widthIn ?? 0.25;
    const h = p.heightIn ?? 0.25;
    return [{ x0: p.xIn - w / 2, y0: p.yIn - h / 2, x1: p.xIn + w / 2, y1: p.yIn + h / 2 }];
  });
  const hits = (c: XY, pad: number): boolean =>
    here.some((s) => s.x1 > c.x - size.widthIn / 2 - pad && s.x0 < c.x + size.widthIn / 2 + pad && s.y1 > c.y - size.heightIn / 2 - pad && s.y0 < c.y + size.heightIn / 2 + pad);
  if (!hits(center, 0)) return null;
  const view = viewportBoxInches(sheet);
  const inside = (c: XY): boolean => c.x - size.widthIn / 2 >= 0 && c.y - size.heightIn / 2 >= 0 && c.x + size.widthIn / 2 <= view.w && c.y + size.heightIn / 2 <= view.h;
  const dirs: readonly XY[] = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 1, y: -1 }, { x: -1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }];
  for (let step = 1; step <= 16; step++) {
    const reach = step * 0.25;
    for (const d of dirs) {
      // Half the box past the spot, then a quarter inch more each round.
      const c = { x: center.x + d.x * (size.widthIn / 2 + reach), y: center.y + d.y * (size.heightIn / 2 + reach) };
      if (inside(c) && !hits(c, 0.06)) return c;
    }
    if (reach >= 4) break;
  }
  return null;
}
