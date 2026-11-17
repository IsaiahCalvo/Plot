import { MASTER_ABBREVIATIONS } from "./abbreviations.ts";
import { editShapeTextOn } from "./draw.ts";
import { requireShape } from "./edit-shared.ts";
import type { Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * One of AutoCAD's Express text tools for Text boxes and Callouts (KAL-749, from the Open CAD Studio study):
 * TCASE changes the case of the words. It is a single edit, so one Undo brings every box back.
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

