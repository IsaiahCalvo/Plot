import type { Point } from "./geom.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { PlaceShapesAction } from "./svg-place.ts";
import { readSvg } from "./svg-read.ts";
import { svgShapes } from "./svg-shapes.ts";

/**
 * SVG import end to end, shared by the desk (sheet/svg-import-ui.ts) and
 * `plot shape svg`: the file's text in, one `placeImportedShapes` step out,
 * with the words that say what landed. Throws plain words when the file is
 * not an SVG or holds nothing Plot can place.
 */

export type SvgImport = {
  readonly action: PlaceShapesAction;
  readonly count: number;
  /** "Placed logo.svg: 42 Annotations, grouped." and what was shrunk or left out. */
  readonly words: string;
};

export function isSvgFileName(name: string, type = ""): boolean {
  return /\.svgz?$/i.test(name) || type === "image/svg+xml";
}

export function svgImport(input: { text: string; fileName: string; sheet: Sheet; at?: Point; newId?: () => string }): SvgImport {
  const text = input.text.replace(/^﻿/, "");
  if (!text.trim()) throw new Error(`${input.fileName} is empty.`);
  let drawing;
  try {
    drawing = readSvg(text);
  } catch (error) {
    throw new Error(`Plot can't read ${input.fileName}. ${error instanceof Error ? error.message : ""}`.trim());
  }
  const room = viewportBoxInches(input.sheet);
  const newId = input.newId ?? (() => crypto.randomUUID());
  const placed = svgShapes(drawing, { at: input.at ?? { xIn: room.w / 2, yIn: room.h / 2 }, room: { w: room.w, h: room.h }, newId });
  const count = placed.shapes.length;
  // "Placed …" is quiet on the desk, as Rayon is: the import shows, picked. A
  // shrink or a part left out is news, so those words lead with "Imported" and toast.
  const news = placed.shrunk || placed.skipped > 0;
  const parts = [`${news ? "Imported" : "Placed"} ${input.fileName}: ${count} ${count === 1 ? "Annotation" : "Annotations, grouped"}.`];
  if (placed.shrunk) parts.push("It was too big for the Viewport, so Plot shrank it to fit.");
  if (placed.skipped > 0) parts.push(`Plot left out ${placed.skipped} ${placed.skipped === 1 ? "part it can't draw" : "parts it can't draw"}, such as pictures.`);
  return { action: { type: "placeImportedShapes", sheetId: input.sheet.id, shapes: placed.shapes, groupId: newId() }, count, words: parts.join(" ") };
}
