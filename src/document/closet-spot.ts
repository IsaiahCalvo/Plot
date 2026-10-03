import { drawTextOn } from "./draw.ts";
import type { Point } from "./geom.ts";
import { closetsOf, type Closet } from "./links/types.ts";
import { boldWidthIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PT } from "./print-text.ts";
import type { Sheet } from "./sheet.ts";
import { viewportBoxInches } from "./sheet.ts";

/**
 * A closet's spot on the plan (first-use ruling 2026-10-03): a boxed tag,
 * "MDF (120)", that shows where the home runs go. It is a plain Text box on
 * the Sheet, so he moves it like any other; the closet remembers which one,
 * and its words follow the closet's name and room.
 */

export type ClosetSpot = { readonly sheetId: string; readonly shapeId: string };

type SpotHost = { readonly closets?: readonly Closet[]; readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

/** "MDF (120)", or "MDF" while the room is blank. */
export function closetSpotText(closet: Pick<Closet, "name" | "room">): string {
  const room = closet.room.trim();
  return room ? `${closet.name} (${room})` : closet.name;
}

const HEIGHT_IN = 0.32;

function widthFor(text: string): number {
  return Math.max(0.6, boldWidthIn(text, SHAPE_TEXT_PT) * 1.15 + SHAPE_TEXT_PAD_X_IN * 2 + 0.12);
}

/** The Sheet with the closet's tag drawn at `at` (the plan's middle when absent), and the new Text box's id. */
export function drawClosetSpot(sheet: Sheet, closet: Closet, at?: Point): { sheet: Sheet; shapeId: string } {
  const text = closetSpotText(closet);
  const widthIn = widthFor(text);
  const box = viewportBoxInches(sheet);
  const origin = at ?? { xIn: box.w / 2 - widthIn / 2, yIn: box.h / 2 - HEIGHT_IN / 2 };
  const drawn = drawTextOn(sheet, { origin, widthIn, heightIn: HEIGHT_IN, text, background: "border" });
  return { sheet: drawn, shapeId: drawn.shapes.at(-1)!.id };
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
  // A deleted closet takes its tag with it.
  const gone = before ? closetsOf(before).filter((old) => old.spot && !closets.some((item) => item.id === old.id)) : [];
  if (!closets.some((closet) => closet.spot) && gone.length === 0) return host;
  let sections = host.sections;
  for (const old of gone) {
    sections = sections.map((section) => (section.sheets.some((sheet) => sheet.id === old.spot!.sheetId) ? { ...section, sheets: section.sheets.map((sheet) => (sheet.id === old.spot!.sheetId ? withoutShape(sheet, old.spot!.shapeId) : sheet)) } : section));
  }
  let nextClosets = closets;
  for (const closet of closets) {
    if (!closet.spot) continue;
    const spot = closet.spot;
    const sheet = sections.flatMap((section) => section.sheets).find((item) => item.id === spot.sheetId);
    const shape = sheet?.shapes.find((item) => item.id === spot.shapeId);
    if (!sheet || !shape || shape.geom.kind !== "text") {
      nextClosets = nextClosets.map((item) => (item.id === closet.id ? (({ spot: _gone, ...rest }) => rest)(item) : item));
      continue;
    }
    const text = closetSpotText(closet);
    if (shape.geom.text === text) continue;
    const geom = { ...shape.geom, text, widthIn: Math.max(shape.geom.widthIn, widthFor(text)) };
    const next: Sheet = { ...sheet, shapes: sheet.shapes.map((item) => (item.id === shape.id ? { ...item, geom } : item)) };
    sections = sections.map((section) => (section.sheets.includes(sheet) ? { ...section, sheets: section.sheets.map((item) => (item === sheet ? next : item)) } : section));
  }
  if (sections === host.sections && nextClosets === closets) return host;
  return { ...host, sections, closets: nextClosets };
}
