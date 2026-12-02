import type { ReplaceHit } from "../document/text-replace.ts";
import { drawingNumber } from "../document/sheet.ts";
import { keyText } from "../shell/keymap.ts";
import { clipPieces, markHit, type Piece } from "./find-replace.ts";
import type { ReplaceOptions } from "../document/text-replace-match.ts";

/**
 * The Replace half of the Find box (find-ui.ts), as AutoCAD's FIND opens it:
 * a "Replace with" field, Match case and Whole word, Replace and Replace all,
 * and each hit's words before and after with the change marked.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Lucide chevron-down; it turns to point right while Replace is shut. */
export const MORE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
/** Lucide corner-down-right: "put this in its place". */
const WITH_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 10 5 5-5 5"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/></svg>`;

export type ReplaceView = { readonly with: string; readonly matchCase: boolean; readonly wholeWord: boolean };

/** The field and the bar under the Find field. Folded away while Replace is shut (fold.css). */
export function replaceSectionHtml(view: ReplaceView, open: boolean): string {
  return `<div class="fold${open ? "" : " is-shut"}" data-find-replace-fold><div class="fold-in"><div class="find-replace" data-find-replace>
      <div class="find-field find-with-field">${WITH_SVG}
        <input type="text" class="find-input" data-find-with data-kind="text" placeholder="Replace with" aria-label="Replace with" autocomplete="off" spellcheck="false" enterkeyhint="done" value="${escapeHtml(view.with)}" />
      </div>
      <div class="find-replace-bar">
        <button type="button" class="p-btn is-ghost find-opt" data-find-case aria-pressed="${view.matchCase}" data-tip="Only the same capitals: CAT6 doesn’t find cat6" data-tip-side="bottom">Match case</button>
        <button type="button" class="p-btn is-ghost find-opt" data-find-whole aria-pressed="${view.wholeWord}" data-tip="Only whole words: TYP doesn’t find TYPICAL" data-tip-side="bottom">Whole word</button>
        <span class="find-replace-gap"></span>
        <button type="button" class="p-btn find-act" data-replace-one data-tip="Replace this one and go to the next" data-tip-side="bottom">Replace</button>
        <button type="button" class="p-btn find-act" data-replace-all data-tip="Replace every one you can change" data-tip-key="${keyText("replace-all")}" data-tip-side="bottom">Replace all</button>
      </div>
    </div></div></div>`;
}

function piecesHtml(pieces: readonly Piece[], tag: "del" | "ins"): string {
  return pieces.map((piece) => (piece.mark ? `<${tag}>${escapeHtml(piece.text)}</${tag}>` : escapeHtml(piece.text))).join("");
}

/** Where the hit is: its Page, or "Unplaced" for a Device not on a plan yet. */
function whereText(hit: ReplaceHit): string {
  return hit.sheetId ? drawingNumber(hit.sheetId) : "Unplaced";
}

/** One row: what it is, where, the words before (found words struck), and after (new words marked). */
export function replaceHitHtml(hit: ReplaceHit, index: number, on: boolean, find: string, replaceWith: string, options: ReplaceOptions): string {
  const marked = markHit(hit, find, replaceWith, options);
  const before = piecesHtml(clipPieces(marked.before), "del");
  const after = hit.empties ? "" : piecesHtml(clipPieces(marked.after), "ins");
  const why = hit.locked ? `<span class="find-why">Its Layer is locked</span>` : hit.empties ? `<span class="find-why is-warn">Deletes the box</span>` : "";
  return `<li role="option" id="find-hit-${index}" class="find-hit find-rhit${hit.locked ? " is-locked" : ""}" aria-selected="${on}" data-find-hit="${index}">
      <span class="find-tag">${escapeHtml(hit.label)}</span><span class="find-where num">${escapeHtml(whereText(hit))}</span>
      <span class="find-line find-before">${before}</span>
      <span class="find-line find-after"><span class="find-arrow" aria-label="becomes">→</span> ${after || `<span class="find-blank">No words</span>`}</span>
      ${why}</li>`;
}

/** The list's words when there is nothing to replace. */
export function replaceEmptyHtml(find: string): string {
  return find
    ? `<li class="find-empty">Nothing to replace for “${escapeHtml(find)}”. Replace changes Text boxes, Callouts, Dimensions, Keynotes and Device fields.</li>`
    : `<li class="find-empty">Type the words to find, then what to put in their place.</li>`;
}

/** The quiet line under the list: plan words Replace can't change. */
export function planNoteText(count: number): string {
  if (count === 0) return "";
  return `${count === 1 ? "1 match is" : `${count} matches are`} printed on the plan PDF. Replace can't change those.`;
}
