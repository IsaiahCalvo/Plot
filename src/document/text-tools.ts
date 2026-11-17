import { MASTER_ABBREVIATIONS } from "./abbreviations.ts";
import { editShapeTextOn } from "./draw.ts";
import { requireShape } from "./edit-shared.ts";
import { orderByPosition } from "./renumber.ts";
import type { Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Two of AutoCAD's Express text tools for Text boxes and Callouts (KAL-749, from the Open CAD Studio study):
 * TCASE changes the case of the words, and TCOUNT numbers the picked boxes 1, 2, 3 in reading order or the
 * order you picked them. Either one is a single edit, so one Undo brings every box back.
 */

export type TextCase = "upper" | "lower" | "title" | "sentence";
export const TEXT_CASES: readonly { readonly key: TextCase; readonly label: string }[] = [
  { key: "upper", label: "UPPER CASE" },
  { key: "lower", label: "lower case" },
  { key: "title", label: "Title Case" },
  { key: "sentence", label: "Sentence case" },
];

/** Codes that stay capitals in Title and Sentence case: the master abbreviations, less the ones that are plain words. */
const PLAIN_WORDS = new Set(["IN", "NO", "ON", "AT", "TO", "OR", "IT", "IS", "AS", "BE", "BY", "DO", "IF", "OF", "SO", "UP", "US", "WE", "AN", "AM", "LA", "C", "D"]);
const KEEP_CAPS = new Set([
  ...MASTER_ABBREVIATIONS.map((item) => item.code.toUpperCase()).filter((code) => /^[A-Z]+$/.test(code) && !PLAIN_WORDS.has(code)),
  "AV", "PA", "CCTV", "EDC", "GC", "HVAC", "PTZ", "POE", "USB", "HDMI", "ADA", "NEC", "NFPA", "UL", "RCP", "NIC", "OFCI", "OFOI", "CFCI", "ID", "TV", "LED", "AC", "DC", "PVC", "EMT", "AWG", "HD", "UTP", "STP", "OSP", "ISP",
]);
/** Short joining words Title case leaves small, unless they start a line or a sentence. */
const SMALL_WORDS = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "in", "nor", "of", "on", "or", "per", "the", "to", "via", "with"]);

function capFirst(word: string): string {
  const at = word.search(/[a-z]/i);
  return at < 0 ? word : word.slice(0, at) + word[at]!.toUpperCase() + word.slice(at + 1);
}

/** One piece of a word (split at - and /): a code keeps its capitals; else it goes lower, capital first when `cap`. */
function casePart(part: string, cap: boolean): string {
  const letters = part.replace(/[^a-z]/gi, "").toUpperCase();
  if (letters && KEEP_CAPS.has(letters)) return part.toUpperCase();
  const low = part.toLowerCase();
  return cap ? capFirst(low) : low;
}

function caseWord(word: string, to: "title" | "sentence", starts: boolean): string {
  // A word with a figure in it is a tag, a height or a cable (C-1-01, 10'-0", CAT6): left as it is, but 2ND reads 2nd.
  if (/\d/.test(word)) return word.replace(/(\d)(st|nd|rd|th)\b/gi, (_m, d: string, end: string) => d + end.toLowerCase());
  if (/^i$/i.test(word.replace(/[^a-z]/gi, "")) && /^[^a-z]*i[^a-z]*$/i.test(word)) return word.toUpperCase();
  const parts = word.split(/([-/])/);
  if (to === "sentence") return parts.map((part, index) => casePart(part, starts && index === 0)).join("");
  const small = !starts && SMALL_WORDS.has(word.replace(/[^a-z]/gi, "").toLowerCase());
  return parts.map((part) => (part === "-" || part === "/" ? part : casePart(part, !small))).join("");
}

/** The words in another case. Title and Sentence keep codes (WAP, AFF) and words with figures as they are. */
export function changeCase(text: string, to: TextCase): string {
  if (to === "upper") return text.toUpperCase();
  if (to === "lower") return text.toLowerCase();
  let starts = true;
  return text
    .split(/(\s+)/)
    .map((piece) => {
      if (piece === "") return piece;
      if (/^\s+$/.test(piece)) {
        if (piece.includes("\n")) starts = true;
        return piece;
      }
      const out = caseWord(piece, to, starts);
      starts = /[.!?]["')\]]*$/.test(piece);
      return out;
    })
    .join("");
}

/** Text boxes and Callouts: the Annotations with words of their own. */
export function hasWords(shape: Shape): boolean {
  return shape.geom.kind === "text" || shape.geom.kind === "callout";
}

function wordsOf(shape: Shape): string {
  return shape.geom.kind === "text" || shape.geom.kind === "callout" ? shape.geom.text : "";
}

function requireWordShapes(sheet: Sheet, shapeIds: readonly string[]): Shape[] {
  const shapes = [...new Set(shapeIds)].map((id) => requireShape(sheet, id)).filter(hasWords);
  if (shapes.length === 0) throw new Error("Pick a Text box or a Callout");
  return shapes;
}

/** TCASE on the picked Text boxes and Callouts; anything else in the pick is left alone. */
export function textCaseOn(sheet: Sheet, shapeIds: readonly string[], to: TextCase): Sheet {
  let next = sheet;
  for (const shape of requireWordShapes(sheet, shapeIds)) {
    const text = changeCase(wordsOf(shape), to);
    if (text !== wordsOf(shape)) next = editShapeTextOn(next, { shapeId: shape.id, text });
  }
  if (next === sheet) throw new Error("The text is in that case already");
  return next;
}

/** Where TCOUNT puts each number: in place of the words, in front of them, or behind them. */
export type CountPlace = "replace" | "front" | "behind";
/** The order the boxes take their numbers: left to right then down, top to bottom then right, or as picked. */
export type CountOrder = "rows" | "columns" | "pick";

export type TextCountOptions = {
  readonly start: number;
  readonly step: number;
  readonly place: CountPlace;
  /** Words around each number, as "RM " and "A" make RM 101A. */
  readonly prefix?: string;
  readonly suffix?: string;
  /** Pad every number to this many figures with leading zeros (01, 02). */
  readonly digits?: number;
};

export function requireCountOptions(options: TextCountOptions): TextCountOptions {
  if (!Number.isInteger(options.start) || !Number.isInteger(options.step)) throw new Error("Type whole numbers for Start and Step");
  if (options.step === 0) throw new Error("Step can't be 0. Type 1 to count up");
  if (!["replace", "front", "behind"].includes(options.place)) throw new Error("Pick where the number goes");
  const digits = options.digits ?? 0;
  if (!Number.isInteger(digits) || digits < 0 || digits > 6) throw new Error("Pad the number to 6 figures or fewer");
  return options;
}

/** The label the box at `index` (0 first) gets: prefix, number, suffix. */
export function countLabel(index: number, options: TextCountOptions): string {
  const value = options.start + index * options.step;
  const figures = String(Math.abs(value)).padStart(options.digits ?? 0, "0");
  return `${options.prefix ?? ""}${value < 0 ? "-" : ""}${figures}${options.suffix ?? ""}`;
}

/** The box's words once its number is in. */
export function countedText(text: string, index: number, options: TextCountOptions): string {
  const label = countLabel(index, options);
  const words = text.trim();
  if (options.place === "replace" || words === "") return label;
  return options.place === "front" ? `${label} ${words}` : `${words} ${label}`;
}

/** The boxes in counting order. `pick` keeps the order given; rows and columns read their middles like Renumber. */
export function orderWordShapes(shapes: readonly Shape[], order: CountOrder): string[] {
  const boxes = shapes.filter(hasWords).flatMap((shape) => {
    const geom = shape.geom;
    if (geom.kind !== "text" && geom.kind !== "callout") return [];
    return [{ id: shape.id, xIn: geom.origin.xIn + geom.widthIn / 2, yIn: geom.origin.yIn + geom.heightIn / 2, h: geom.heightIn }];
  });
  if (order === "pick") return boxes.map((box) => box.id);
  const heights = boxes.map((box) => box.h).sort((a, b) => a - b);
  // Boxes whose middles sit within most of a box's height share a row, as Renumber bands Blocks.
  const band = Math.max(0.05, (heights[Math.floor(heights.length / 2)] ?? 0.2) * 0.75);
  return orderByPosition(boxes, order, band);
}

/** TCOUNT: number the boxes in the order given. Anything that isn't a Text box or a Callout is skipped. */
export function textCountOn(sheet: Sheet, shapeIds: readonly string[], options: TextCountOptions): Sheet {
  const clean = requireCountOptions(options);
  let next = sheet;
  requireWordShapes(sheet, shapeIds).forEach((shape, index) => {
    next = editShapeTextOn(next, { shapeId: shape.id, text: countedText(wordsOf(shape), index, clean) });
  });
  return next;
}
