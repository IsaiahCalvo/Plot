import type { PlotDocument } from "../document/model.ts";
import type { PlanTextBox } from "../document/plan-text.ts";
import { findPattern, type ReplaceOptions } from "../document/text-replace-match.ts";
import { replaceGuard, type ReplaceHit } from "../document/text-replace.ts";
import type { FindHit } from "./find-search.ts";

/**
 * The pure side of Replace in the Find box (find-ui.ts): the before and after
 * of one hit with the changed words marked, where a hit sends the view, how
 * many plan words Replace can't touch, and what the box says when it is done.
 */

/** A run of words, marked when it is the found words (before) or the new words (after). */
export type Piece = { readonly text: string; readonly mark: boolean };
export type MarkedSwap = { readonly before: readonly Piece[]; readonly after: readonly Piece[] };

function guardSpans(text: string, guard: RegExp | undefined): [number, number][] {
  if (!guard) return [];
  const flags = guard.flags.includes("g") ? guard.flags : `${guard.flags}g`;
  return [...text.matchAll(new RegExp(guard.source, flags))].map((m) => [m.index!, m.index! + m[0].length]);
}

function push(pieces: Piece[], text: string, mark: boolean): void {
  if (text === "") return;
  const last = pieces.at(-1);
  if (last && last.mark === mark) pieces[pieces.length - 1] = { text: last.text + text, mark };
  else pieces.push({ text, mark });
}

/**
 * The text before and after, cut where the words change: the same matches
 * `swapText` replaces, guarded spans (a keynote's live page number, a
 * Dimension's `<>`) left alone.
 */
export function markSwap(text: string, find: string, replaceWith: string, options: ReplaceOptions = {}, guard?: RegExp): MarkedSwap {
  const pattern = findPattern(find, options);
  if (!pattern || text === "") return { before: text ? [{ text, mark: false }] : [], after: text ? [{ text, mark: false }] : [] };
  const spans = guardSpans(text, guard);
  const before: Piece[] = [];
  const after: Piece[] = [];
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    const from = match.index!;
    const to = from + match[0].length;
    if (match[0] === "" || spans.some(([a, b]) => from < b && to > a)) continue;
    push(before, text.slice(at, from), false);
    push(after, text.slice(at, from), false);
    push(before, match[0], true);
    push(after, replaceWith, true);
    at = to;
  }
  push(before, text.slice(at), false);
  push(after, text.slice(at), false);
  return { before, after };
}

/** The pieces of one hit, by its kind's guard. */
export function markHit(hit: ReplaceHit, find: string, replaceWith: string, options: ReplaceOptions = {}): MarkedSwap {
  return markSwap(hit.before, find, replaceWith, options, replaceGuard(hit.in));
}

/**
 * One line to show: line breaks read as spaces, and a long run of words before
 * the first mark is cut to its last `lead` letters behind an ellipsis, so the
 * changed words are in view in a narrow list.
 */
export function clipPieces(pieces: readonly Piece[], lead = 18): Piece[] {
  const flat = pieces.map((piece) => ({ ...piece, text: piece.text.replace(/\s+/g, " ") })).filter((piece) => piece.text !== "");
  const head = flat[0];
  if (head && !head.mark) {
    const words = head.text.trimStart();
    let tail = words.slice(words.length - lead);
    // Start at a whole word when the cut fell inside one.
    if (words[words.length - lead - 1] !== " " && /\s/.test(tail.trimEnd())) tail = tail.slice(tail.search(/\s/) + 1);
    flat[0] = { text: flat.length > 1 && words.length > lead ? `…${tail}` : words, mark: false };
  }
  return flat.filter((piece) => piece.text !== "");
}

/** Where a click on a hit sends the view: the same places Find goes. */
export function replaceHitToFind(hit: ReplaceHit, document: Pick<PlotDocument, "sections" | "devices">): FindHit | null {
  if (hit.in === "device" && hit.deviceId) {
    const device = document.devices.find((item) => item.id === hit.deviceId);
    if (!device) return null;
    const sheet = device.placement.kind === "placed" ? device.placement.sheetId : "Unplaced";
    return { kind: "device", deviceId: device.id, tag: device.name, block: "", sheet, field: hit.label, value: hit.before, rank: 0 };
  }
  if (!hit.sheetId) return null;
  if (hit.in === "keynote" && hit.noteId) {
    const sheet = document.sections.flatMap((section) => section.sheets).find((item) => item.id === hit.sheetId);
    const note = sheet?.notes?.notes.find((item) => item.id === hit.noteId);
    return note ? { kind: "note", sheetId: hit.sheetId, noteId: note.id, number: note.number, text: note.text, rank: 0 } : null;
  }
  return hit.shapeId ? { kind: "annotation", sheetId: hit.sheetId, shapeId: hit.shapeId, text: hit.before, rank: 0 } : null;
}

/** How many words printed on the plan PDFs match: Replace can't change those, and the box says so. */
export function planWordMatches(planWords: ReadonlyMap<string, readonly PlanTextBox[]>, find: string, options: ReplaceOptions = {}): number {
  const pattern = findPattern(find, options);
  if (!pattern) return 0;
  let count = 0;
  for (const boxes of planWords.values()) {
    for (const box of boxes) {
      // Plot's own printed words (a door number, a keynote oval) are Plot's, found as what they are.
      if (!box.own && box.text.match(pattern)) count += 1;
    }
  }
  return count;
}

/** "Replaced 7 in 5 places. Ctrl+Z undoes it." */
export function replacedMessage(count: number, places: number, undoKey: string): string {
  return `Replaced ${count} in ${places} ${places === 1 ? "place" : "places"}. ${undoKey} undoes it.`;
}

/**
 * The row to stand on after Replace changed the row at `index`: the next one.
 * A hit whose new words still hold the find (CAT6 to CAT6A) stays in the list,
 * so the next row is one further down; a hit that went away left the next one
 * in its place.
 */
export function nextAfterReplace(before: readonly ReplaceHit[], after: readonly ReplaceHit[], index: number): number {
  if (after.length === 0) return 0;
  const id = before[index]?.id;
  const stayed = id ? after.findIndex((hit) => hit.id === id) : -1;
  const next = stayed >= 0 ? stayed + 1 : Math.min(index, after.length - 1);
  return next >= after.length ? 0 : next;
}
