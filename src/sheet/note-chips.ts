import { refChoices } from "../document/note-ref-choices.ts";
import { resolveRef, type NoteRefHost } from "../document/note-refs.ts";
import { currentDocument } from "../shell/contracts.ts";

/**
 * A page reference in a note reads as a chip while he types (UI audit 11, Left 3): "{sheet:riser}"
 * shows as "Riser · C01", the way Notion and Bluebeam show a link. The token stays in the note's
 * words underneath, so the print, the undo step and the command line are unchanged.
 *
 * The Notes pane's field is a textarea, which cannot style part of its text. Its words go see-through
 * and a copy behind it (`.nl-mirror`) draws them, each token a chip the token's own width, so the
 * caret and the selection still land where the words are. The caret never stops inside a token:
 * it jumps to the token's end, and Backspace or Delete next to one takes the whole token out.
 */

const TOKEN = /\{(sheets?):([^{}\n]{1,80})\}/g;
// The Notes pane's field, and the paper's Notes frame (UI audit 12, Left 2).
const FIELD = "[data-nl-text], [data-note-text]";

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** "Riser · C01", "Typical A1 · L01", "L Sheets · L01 through L03"; a page it cannot find reads its plain words. */
export function chipLabel(host: NoteRefHost | undefined, token: string): string {
  if (!host) return token;
  const choice = refChoices(host).find((item) => item.token.toLowerCase() === token.toLowerCase());
  if (choice) return `${choice.label} · ${choice.prints}`;
  const match = /^\{(sheets?):(.+)\}$/.exec(token);
  return match ? resolveRef(host, match[1] === "sheets" ? "sheets" : "sheet", match[2]!).text : token;
}

/** Where each token sits in the words. */
export function tokenSpans(text: string): { start: number; end: number; token: string }[] {
  return [...text.matchAll(TOKEN)].map((hit) => ({ start: hit.index, end: hit.index + hit[0].length, token: hit[0] }));
}

/** The copy behind the field: the words as typed, each token a chip of the same width. */
export function noteMirrorHtml(host: NoteRefHost | undefined, text: string): string {
  let out = "";
  let at = 0;
  for (const span of tokenSpans(text)) {
    out += esc(text.slice(at, span.start));
    out += `<span class="nl-chip" data-chip="${esc(chipLabel(host, span.token))}">${esc(span.token)}</span>`;
    at = span.end;
  }
  // A last empty line still takes its height, as it does in the field.
  return `${out}${esc(text.slice(at))}​`;
}

/** The field and its copy, for the Notes pane's row. */
export function noteFieldHtml(host: NoteRefHost | undefined, text: string, textarea: string, extra = ""): string {
  const chips = tokenSpans(text).length > 0;
  return `<div class="nl-field ${extra} ${chips ? "has-chips" : ""}"><div class="nl-mirror" data-nl-mirror aria-hidden="true">${chips ? noteMirrorHtml(host, text) : ""}</div>${textarea}</div>`;
}

function refresh(field: HTMLTextAreaElement): void {
  const wrap = field.closest<HTMLElement>(".nl-field");
  const copy = wrap?.querySelector<HTMLElement>("[data-nl-mirror]");
  if (!wrap || !copy) return;
  const chips = tokenSpans(field.value).length > 0;
  wrap.classList.toggle("has-chips", chips);
  copy.innerHTML = chips ? noteMirrorHtml((currentDocument.peek()?.() ?? undefined) as NoteRefHost | undefined, field.value) : "";
  copy.scrollTop = field.scrollTop;
}

const isField = (node: EventTarget | null): node is HTMLTextAreaElement => node instanceof HTMLTextAreaElement && node.matches(FIELD);

/** The token the caret sits strictly inside, if any. */
const inside = (text: string, caret: number) => tokenSpans(text).find((span) => caret > span.start && caret < span.end);

/** Take a whole token out, as one edit the note's own input listener saves. */
function cut(field: HTMLTextAreaElement, span: { start: number; end: number }): void {
  field.setRangeText("", span.start, span.end, "start");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function onKeyDown(event: KeyboardEvent): void {
  const field = event.target;
  if (!isField(field) || event.defaultPrevented || field.selectionStart !== field.selectionEnd) return;
  const caret = field.selectionStart;
  const spans = tokenSpans(field.value);
  const hit =
    event.key === "Backspace" ? spans.find((span) => span.end === caret)
    : event.key === "Delete" ? spans.find((span) => span.start === caret)
    : undefined;
  if (!hit) return;
  event.preventDefault();
  cut(field, hit);
}

/** The caret never rests inside a token: arrows and clicks land it at the token's nearer end. */
function onSelect(): void {
  const field = document.activeElement;
  if (!isField(field) || field.selectionStart !== field.selectionEnd) return;
  const span = inside(field.value, field.selectionStart);
  if (!span) return;
  const to = field.selectionStart - span.start < span.end - field.selectionStart ? span.start : span.end;
  field.setSelectionRange(to, to);
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotNoteChips) {
    marks.__plotNoteChips = true;
    document.addEventListener("input", (event) => {
      if (isField(event.target)) refresh(event.target);
    });
    // The paper's field swaps the printed words for the typed ones on focus and back on blur.
    const later = (event: Event): void => {
      if (isField(event.target)) {
        const field = event.target;
        setTimeout(() => refresh(field), 0);
      }
    };
    document.addEventListener("focusin", later);
    document.addEventListener("focusout", later);
    document.addEventListener(
      "scroll",
      (event) => {
        if (!isField(event.target)) return;
        const copy = event.target.closest(".nl-field")?.querySelector<HTMLElement>("[data-nl-mirror]");
        if (copy) copy.scrollTop = event.target.scrollTop;
      },
      true,
    );
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("selectionchange", onSelect);
  }
}
