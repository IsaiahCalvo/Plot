/**
 * The Notes panel list is typed like a numbered list in Word, or a side list in
 * Survey: each row is its note's text. Enter goes to the next note and makes a
 * new one after the last, Shift+Enter breaks the line, Backspace in an empty
 * note removes it, and Up and Down at the edge of a note walk the list.
 *
 * One set of delegated listeners on `document`, installed once, so a repaint
 * of the left panel between keys cannot drop one. `main.ts` fills `notesListActions`.
 */

import { typedKey } from "../shell/keyboards.ts";

export type NotesListActions = {
  select: (noteId: string) => Promise<void>;
  edit: (noteId: string, text: string) => void;
  /** Adds a note after the last one and resolves with its id. */
  add: () => Promise<string | null>;
  /** Removes an empty note; resolves false when it was kept (it has Markers). */
  remove: (noteId: string) => Promise<boolean>;
};

export const notesListActions: { current: NotesListActions | null } = { current: null };

const FIELD = "[data-nl-text]";

/** The paper's Notes frame types the same way as the panel list; the keys work where he is. */
const PAPER_FIELD = "[data-notes-frame] [data-note-id] [data-note-text]";
let typingOn: "list" | "paper" = "list";

function fieldFor(noteId: string): HTMLTextAreaElement | null {
  if (typingOn === "paper") {
    return document.querySelector<HTMLTextAreaElement>(`[data-notes-frame] [data-note-id="${CSS.escape(noteId)}"] [data-note-text]`);
  }
  return document.querySelector<HTMLTextAreaElement>(`${FIELD}[data-nl-text="${CSS.escape(noteId)}"]`);
}

function noteIdOf(field: HTMLTextAreaElement): string {
  return field.dataset.nlText ?? field.closest<HTMLElement>("[data-note-id]")?.dataset.noteId ?? "";
}

function rowIds(): string[] {
  return [...document.querySelectorAll<HTMLTextAreaElement>(typingOn === "paper" ? PAPER_FIELD : FIELD)].map(noteIdOf);
}

/** A repaint replaces the row; put the caret back where it was. */
function focusRow(noteId: string, caret: number | "end" = "end"): void {
  const field = fieldFor(noteId);
  if (!field) {
    return;
  }
  field.focus();
  const at = caret === "end" ? field.value.length : Math.min(caret, field.value.length);
  field.setSelectionRange(at, at);
  if (typingOn === "list") {
    fitRow(field);
  }
}

/** Put the caret in a note of the Notes panel list. */
export function focusNoteRow(noteId: string, caret: number | "end" = "end"): void {
  typingOn = "list";
  focusRow(noteId, caret);
}

function fitRow(field: HTMLTextAreaElement): void {
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight}px`;
}

/** The paper's copy of the same note follows the row as he types, and back. */
function mirror(noteId: string, text: string, from: "list" | "paper"): void {
  const selector =
    from === "list"
      ? `[data-notes-frame] [data-note-id="${CSS.escape(noteId)}"] [data-note-text]`
      : `${FIELD}[data-nl-text="${CSS.escape(noteId)}"]`;
  const other = document.querySelector<HTMLTextAreaElement>(selector);
  if (other && other.value !== text) {
    other.value = text;
    if (from === "paper") {
      fitRow(other);
    }
  }
}

async function onFocusIn(event: FocusEvent): Promise<void> {
  const field = event.target;
  if (!(field instanceof HTMLTextAreaElement) || field.dataset.nlText === undefined) {
    return;
  }
  const id = field.dataset.nlText;
  const caret = field.selectionStart;
  const row = field.closest(".nl-row");
  if (!row || row.classList.contains("is-picked") || !notesListActions.current) {
    return;
  }
  const left = leaves;
  await notesListActions.current.select(id);
  // He pressed Esc while the pick was being saved: the caret stays out of the note.
  if (left !== leaves) return;
  if (document.activeElement !== fieldFor(id)) {
    focusNoteRow(id, caret);
  }
}

function onInput(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLTextAreaElement)) {
    return;
  }
  if (field.dataset.nlText !== undefined) {
    fitRow(field);
    mirror(field.dataset.nlText, field.value, "list");
    notesListActions.current?.edit(field.dataset.nlText, field.value);
    return;
  }
  const paperRow = field.dataset.noteText !== undefined ? field.closest<HTMLElement>("[data-note-id]") : null;
  if (paperRow?.dataset.noteId) {
    mirror(paperRow.dataset.noteId, field.value, "paper");
  }
}

/**
 * Critique 4, finding 9: keys typed within about 40 ms of Enter went to the
 * command line, because the new note's field did not exist yet and the old one
 * had been repainted away. From Enter until the new field has focus, every
 * key is held here and typed into the new note, in order, Enter included.
 */
let held: string[] | null = null;

function onEarlyKey(event: KeyboardEvent): void {
  if (!held || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
    return;
  }
  if (event.key.length !== 1 && event.key !== "Enter" && event.key !== "Backspace") {
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  held.push(typedKey(event));
}

async function addThenDrain(actions: NotesListActions): Promise<void> {
  held = [];
  let id = await actions.add();
  if (id) {
    focusNoteRow(id);
  }
  while (held.length > 0 && id) {
    const field = fieldFor(id);
    const key = held.shift()!;
    if (!field) {
      break;
    }
    if (key === "Enter") {
      if (field.value.trim() === "") {
        continue;
      }
      id = await actions.add();
      if (id) {
        focusNoteRow(id);
      }
      continue;
    }
    field.value = key === "Backspace" ? field.value.slice(0, -1) : field.value + key;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  held = null;
  if (id) {
    focusNoteRow(id);
  }
}

function step(from: string, by: 1 | -1): void {
  const ids = rowIds();
  const next = ids[ids.indexOf(from) + by];
  if (next) {
    focusRow(next);
  }
}

async function onKeyDown(event: KeyboardEvent): Promise<void> {
  const field = event.target;
  if (!(field instanceof HTMLTextAreaElement) || (field.dataset.nlText === undefined && !field.matches(PAPER_FIELD))) {
    return;
  }
  typingOn = field.dataset.nlText === undefined ? "paper" : "list";
  const id = noteIdOf(field);
  const actions = notesListActions.current;
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey || !actions) {
    return;
  }
  // The desk's own keys (Space pans, letters open the command line) never see these.
  event.stopPropagation();
  const { selectionStart: start, selectionEnd: end, value } = field;
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    const ids = rowIds();
    const after = ids[ids.indexOf(id) + 1];
    if (after) {
      focusRow(after);
      return;
    }
    if (value.trim() === "") {
      return;
    }
    await addThenDrain(actions);
    return;
  }
  if (event.key === "Backspace" && value === "" && rowIds().length > 1) {
    event.preventDefault();
    const ids = rowIds();
    const at = ids.indexOf(id);
    const land = ids[at - 1] ?? ids[at + 1];
    if ((await actions.remove(id)) && land) {
      focusRow(land);
    }
    return;
  }
  if (event.key === "ArrowUp" && start === end && !value.slice(0, start).includes("\n")) {
    event.preventDefault();
    step(id, -1);
    return;
  }
  if (event.key === "ArrowDown" && start === end && !value.slice(end).includes("\n")) {
    event.preventDefault();
    step(id, 1);
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    // He left the note: a paint that began while he was in it must not put the caret back (keepNoteFocus).
    leaves += 1;
    field.blur();
    // The plan takes the keys: they fell to nothing, so the next Esc, arrow or Delete did nothing (fault 53).
    const toDesk = (): void => {
      if (!document.activeElement || document.activeElement === document.body) document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)")?.focus({ preventScroll: true });
    };
    toDesk();
    requestAnimationFrame(toDesk);
  }
}

/**
 * A repaint rebuilds the Notes list and the paper's Notes frame. The note he
 * is typing in, and its caret, come back afterwards, as `keepPanelFocus` does
 * for the properties panel. The list sits outside the paint's slots and
 * carries the typed text, so the paint after a keystroke (the save answering,
 * a toast) is a full one: it used to drop the caret on the desk mid word, and
 * the next letters opened the command line instead of reaching the note.
 * `main.ts` calls this around each paint.
 */
/** Counts each Esc out of a note, so a paint in flight knows he has left. */
let leaves = 0;

export function keepNoteFocus(): () => void {
  const active = typeof document === "undefined" ? null : document.activeElement;
  if (!(active instanceof HTMLTextAreaElement)) {
    return () => {};
  }
  const on: "list" | "paper" | null = active.dataset.nlText !== undefined ? "list" : active.matches(PAPER_FIELD) ? "paper" : null;
  const id = on ? noteIdOf(active) : "";
  if (!on || !id) {
    return () => {};
  }
  const [start, end] = [active.selectionStart, active.selectionEnd];
  const left = leaves;
  return () => {
    if (left !== leaves) return;
    const field =
      on === "paper"
        ? document.querySelector<HTMLTextAreaElement>(`[data-notes-frame] [data-note-id="${CSS.escape(id)}"] [data-note-text]`)
        : document.querySelector<HTMLTextAreaElement>(`${FIELD}[data-nl-text="${CSS.escape(id)}"]`);
    if (!field || field === document.activeElement || field.disabled) {
      return;
    }
    field.focus({ preventScroll: true });
    field.setSelectionRange(Math.min(start, field.value.length), Math.min(end, field.value.length));
    if (on === "list") {
      fitRow(field);
    }
  };
}

/** Size every row to its text after a repaint. */
export function fitNoteRows(root: ParentNode = document): void {
  root.querySelectorAll<HTMLTextAreaElement>(FIELD).forEach(fitRow);
}

let installed = false;

// Registered at import, ahead of the desk's and the command line's key
// listeners, so a held key never reaches them.
if (typeof window !== "undefined") {
  window.addEventListener("keydown", onEarlyKey, true);
}

export function installNotesList(): void {
  if (installed || typeof document === "undefined") {
    return;
  }
  installed = true;
  document.addEventListener("focusin", (event) => void onFocusIn(event));
  document.addEventListener("input", onInput);
  document.addEventListener("keydown", (event) => void onKeyDown(event));
  document.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    if (from?.closest("[data-nl-add]") && notesListActions.current) {
      // As Enter does: an empty last note is the one to type in, not a second blank (UI audit 41).
      typingOn = "list";
      const blank = rowIds().at(-1);
      if (blank && fieldFor(blank)?.value.trim() === "") {
        focusNoteRow(blank);
        return;
      }
      void notesListActions.current.add().then((created) => created && focusNoteRow(created));
      return;
    }
    // The number and the count belong to the row too: a click opens its note.
    const row = from?.closest<HTMLElement>("[data-note-row]");
    if (row?.dataset.noteRow && !from?.closest(FIELD)) {
      focusNoteRow(row.dataset.noteRow);
    }
  });
}
