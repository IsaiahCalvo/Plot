import { MIN_TAG_PT } from "./device.ts";
import { drawCalloutOn, drawTextOn } from "./draw.ts";
import type { Point } from "./geom.ts";
import { closetSpotsOf, closetsOf, type Closet } from "./links/types.ts";
import { boldWidthIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PT } from "./print-text.ts";
import type { Sheet } from "./sheet.ts";
import { viewportBoxInches } from "./sheet.ts";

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
  return room ? `${closet.name} (${room})` : closet.name;
}

/** One line of the tag with its padding. */
function heightFor(sizePt: number): number {
  return Math.round(((sizePt / SHAPE_TEXT_PT) * (13 * 1.25)) / 96 * 10000) / 10000 + 0.1;
}

function widthFor(text: string, sizePt: number = SHAPE_TEXT_PT): number {
  return Math.max(0.6, boldWidthIn(text, sizePt) + SHAPE_TEXT_PAD_X_IN * 2 + 0.16);
}

/** The tag's box, inches: what `plot closet spot --at` centers on its spot. */
export function closetSpotSize(closet: Pick<Closet, "name" | "room">, sizePt: number): { widthIn: number; heightIn: number } {
  return { widthIn: widthFor(closetSpotText(closet), sizePt), heightIn: heightFor(sizePt) };
}

/**
 * The Sheet with the closet's tag drawn at `at` (the plan's middle when absent), and the new Shape's id.
 * With `label`, the words stand there instead (the box's top left), a Callout whose tip is the closet's spot:
 * the middle of where the plain tag would sit, which cables still measure to.
 */
export function drawClosetSpot(sheet: Sheet, closet: Closet, at?: Point, sizePt: number = closetSpotPt({}), label?: Point): { sheet: Sheet; shapeId: string } {
  const text = closetSpotText(closet);
  const widthIn = widthFor(text, sizePt);
  const heightIn = heightFor(sizePt);
  const box = viewportBoxInches(sheet);
  const origin = at ?? { xIn: box.w / 2 - widthIn / 2, yIn: box.h / 2 - heightIn / 2 };
  const drawn = label
    ? drawCalloutOn(sheet, { tip: { xIn: origin.xIn + widthIn / 2, yIn: origin.yIn + heightIn / 2 }, origin: label, widthIn, heightIn, text, background: "border", sizePt })
    : drawTextOn(sheet, { origin, widthIn, heightIn, text, background: "border", sizePt, align: "center" });
  const last = drawn.shapes.at(-1)!;
  if (last.geom.kind !== "callout" || last.geom.weight === undefined) return { sheet: drawn, shapeId: last.id };
  // Bold, as the plain tag prints: a new Callout's words are a note's regular face.
  const { weight: _regular, ...bold } = last.geom;
  return { sheet: { ...drawn, shapes: [...drawn.shapes.slice(0, -1), { ...last, geom: bold }] }, shapeId: last.id };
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
      const { knee: _moved, ...geom } = shape.geom;
      return { ...shape, geom: { ...geom, tip: was.geom.tip, ...(was.geom.knee ? { knee: was.geom.knee } : {}) } };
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
    const text = closetSpotText(closet);
    // A tag placed before tags had a size grows to the rule too; the job's tag size moves it.
    const sizePt = closetSpotPt(host);
    for (const spot of live) {
      const sheet = sections.flatMap((section) => section.sheets).find((item) => item.id === spot.sheetId)!;
      const shape = sheet.shapes.find((item) => item.id === spot.shapeId)!;
      if ((shape.geom.kind !== "text" && shape.geom.kind !== "callout") || (shape.geom.text === text && shape.geom.sizePt === sizePt)) continue;
      const geom = { ...shape.geom, text, sizePt, heightIn: Math.max(shape.geom.heightIn, heightFor(sizePt)), widthIn: Math.max(shape.geom.widthIn, widthFor(text, sizePt)) };
      const next: Sheet = { ...sheet, shapes: sheet.shapes.map((item) => (item.id === shape.id ? { ...item, geom } : item)) };
      sections = sections.map((section) => (section.sheets.includes(sheet) ? { ...section, sheets: section.sheets.map((item) => (item === sheet ? next : item)) } : section));
    }
  }
  if (sections === host.sections && nextClosets === closets) return host;
  return { ...host, sections, closets: nextClosets };
}
