import { filterChoices, refChoices, type RefChoice } from "../document/note-ref-choices.ts";
import { choiceName } from "../document/note-refs-live.ts";
import { currentDocument, showStatus } from "../shell/contracts.ts";

/**
 * The reference picker (slice 15 leftover): in a note, "{" or the Notes pane's
 * "Insert page" opens a list of the set's pages by what they are. Typing
 * filters it, the arrows move, Enter or a click puts the token in at the
 * caret ("{sheet:riser}"), Esc closes it. The note shows what it prints at once.
 *
 * Works in both places a note is typed: the Notes pane's rows and the paper's
 * Notes frame. One set of listeners, installed once.
 */

const FIELDS = "[data-nl-text], [data-notes-frame] [data-note-text]";
const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

type Open = {
  /** The note, and where he types it: a repaint between keys replaces the field itself. */
  noteId: string;
  on: "list" | "paper";
  /** Where the "{" sits. */
  brace: number;
  /** The "{" came from the button, so Esc takes it back out. */
  fromButton: boolean;
  shown: RefChoice[];
  active: number;
};

let open: Open | null = null;
let box: HTMLDivElement | null = null;
let busy = false;
/** The last note field he typed in, and its caret, for the button. */
let last: { noteId: string; on: "list" | "paper"; caret: number } | null = null;

const isNoteField = (node: EventTarget | null): node is HTMLTextAreaElement => node instanceof HTMLTextAreaElement && node.matches(FIELDS);

const whereOf = (field: HTMLTextAreaElement): { noteId: string; on: "list" | "paper" } =>
  field.dataset.nlText !== undefined
    ? { noteId: field.dataset.nlText, on: "list" }
    : { noteId: field.closest<HTMLElement>("[data-note-id]")?.dataset.noteId ?? "", on: "paper" };

/** The note's field as it is on screen now. */
function fieldOf(at: { noteId: string; on: "list" | "paper" }): HTMLTextAreaElement | null {
  const id = CSS.escape(at.noteId);
  return document.querySelector<HTMLTextAreaElement>(at.on === "list" ? `[data-nl-text="${id}"]` : `[data-notes-frame] [data-note-id="${id}"] [data-note-text]`);
}

const noteNumber = (field: HTMLTextAreaElement): string =>
  field.closest<HTMLElement>("[data-note-row]")?.querySelector(".nl-num")?.textContent?.trim() ??
  field.closest<HTMLElement>("[data-note-id]")?.querySelector<HTMLInputElement>("[data-note-number]")?.value ??
  "";

function query(): string | null {
  const field = open ? fieldOf(open) : null;
  if (!open || !field) return null;
  const caret = field.selectionStart;
  const text = field.value;
  if (text[open.brace] !== "{" || caret <= open.brace) return null;
  const typed = text.slice(open.brace + 1, caret);
  return /[{}\n]/.test(typed) || typed.length > 40 ? null : typed;
}

function rowHtml(item: RefChoice, at: number, active: boolean): string {
  const draft = item.draft ? `<span class="nr-draft">Draft</span>` : "";
  return `<button type="button" class="menu-item nr-item${item.draft ? " is-draft" : ""}${active ? " is-active" : ""}" role="option" aria-selected="${active}" data-nr-at="${at}" title="${esc(item.token)}">
    <span class="nr-name">${esc(item.label)}${item.detail ? `<span class="nr-detail"> · ${esc(item.detail)}</span>` : ""}</span>${draft}<span class="nr-prints num">${esc(item.prints)}</span></button>`;
}

function paint(): void {
  if (!open) return;
  const doc = currentDocument.peek()?.();
  const typed = query();
  if (!doc || typed === null) return close(false);
  open.shown = filterChoices(refChoices(doc), typed);
  open.active = Math.min(open.active, Math.max(0, open.shown.length - 1));
  if (!box) {
    box = document.createElement("div");
    box.className = "popover nr-picker";
    box.setAttribute("role", "listbox");
    box.setAttribute("aria-label", "Insert a page");
    box.dataset.noteRefPicker = "";
    // A press in the list keeps the caret in the note.
    box.addEventListener("mousedown", (event) => event.preventDefault());
    box.addEventListener("click", (event) => {
      const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-nr-at]") : null;
      if (row) pick(Number(row.dataset.nrAt));
    });
    document.body.append(box);
  }
  let group = "";
  const rows = open.shown
    .map((item, at) => {
      const head = item.group !== group ? `<p class="menu-group">${esc(item.group)}</p>` : "";
      group = item.group;
      return head + rowHtml(item, at, at === open!.active);
    })
    .join("");
  const empty = `<p class="menu-note">No page matches "${esc(typed)}". Keep typing, or press Esc.</p>`;
  box.innerHTML = `<p class="popover-head">Insert a page${typed ? ` · "${esc(typed)}"` : ""}</p><div class="nr-rows">${rows || empty}</div><p class="menu-note nr-keys">Arrows move · Enter inserts · Esc closes</p>`;
  place();
  box.querySelector(".nr-item.is-active")?.scrollIntoView({ block: "nearest" });
}

/** Under the note, or above it when the window runs out; never off the side. */
function place(): void {
  if (!open || !box) return;
  const field = fieldOf(open);
  if (!field) return;
  const rect = field.getBoundingClientRect();
  const width = Math.min(320, window.innerWidth - 16);
  box.style.position = "fixed";
  box.style.width = `${width}px`;
  box.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
  const below = window.innerHeight - rect.bottom - 8;
  const height = Math.min(box.scrollHeight, 360);
  box.style.maxHeight = "360px";
  box.style.top = below >= height || below >= rect.top ? `${rect.bottom + 4}px` : `${Math.max(8, rect.top - height - 4)}px`;
}

function close(takeBack: boolean): void {
  const was = open;
  open = null;
  box?.remove();
  box = null;
  const field = was ? fieldOf(was) : null;
  if (takeBack && was?.fromButton && field && field.value[was.brace] === "{") {
    const caret = field.selectionStart;
    setValue(field, field.value.slice(0, was.brace) + field.value.slice(was.brace + 1), Math.max(was.brace, caret - 1));
  }
}

/** Write the note's words as if typed, so the list, the paper and "Prints:" all follow. */
function setValue(field: HTMLTextAreaElement, value: string, caret: number): void {
  busy = true;
  field.value = value;
  field.setSelectionRange(caret, caret);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  busy = false;
}

function pick(at: number): void {
  if (!open) return;
  const item = open.shown[at];
  if (!item) return;
  const { brace } = open;
  const field = fieldOf(open);
  if (!field) return close(false);
  const caret = field.selectionStart;
  close(false);
  setValue(field, field.value.slice(0, brace) + item.token + field.value.slice(caret), brace + item.token.length);
  field.focus();
  const number = noteNumber(field);
  const where = number ? `Keynote ${number}` : "The keynote";
  const message = item.draft
    ? `${where} now points at ${choiceName(item)}. ${item.prints} is a draft, so it prints plain words until you put it in the set.`
    : `${where} now points at ${choiceName(item)}. It prints ${item.prints}.`;
  showStatus.peek()?.(message, "ok");
}

function start(field: HTMLTextAreaElement, brace: number, fromButton: boolean): void {
  open = { ...whereOf(field), brace, fromButton, shown: [], active: 0 };
  paint();
}

function onInput(event: Event): void {
  if (busy || !isNoteField(event.target)) return;
  const field = event.target;
  if (open && fieldOf(open) !== field) close(false);
  if (open) return paint();
  const caret = field.selectionStart;
  const typedBrace = event instanceof InputEvent && event.data === "{" && field.value[caret - 1] === "{";
  if (typedBrace) start(field, caret - 1, false);
}

function onKey(event: KeyboardEvent): void {
  if (!open || event.target !== fieldOf(open) || event.isComposing) return;
  const keys: Record<string, () => void> = {
    ArrowDown: () => (open!.active = Math.min(open!.active + 1, open!.shown.length - 1)),
    ArrowUp: () => (open!.active = Math.max(open!.active - 1, 0)),
    Enter: () => pick(open!.active),
    Tab: () => pick(open!.active),
    Escape: () => close(true),
  };
  const run = keys[event.key];
  if (!run || (event.key === "Tab" && open.shown.length === 0)) return;
  // Ahead of the note list's own keys (Enter makes a new note) and the desk's (Esc).
  event.preventDefault();
  event.stopImmediatePropagation();
  if (event.key === "Enter" && open.shown.length === 0) return;
  run();
  if (open) paint();
}

/** The Notes pane's "Insert page": a "{" at the caret of the note he was in (or the picked one), and the list. */
async function insertFromButton(button: HTMLElement): Promise<void> {
  const pane = button.closest<HTMLElement>("[data-notes-list]");
  const kept = last?.on === "list" && fieldOf(last) ? last : null;
  const picked = pane?.querySelector<HTMLTextAreaElement>(".nl-row.is-picked [data-nl-text]") ?? null;
  const first = pane?.querySelector<HTMLTextAreaElement>("[data-nl-text]") ?? null;
  const chosen = kept ? fieldOf(kept) : (picked ?? first);
  if (!chosen) {
    showStatus.peek()?.("Add a keynote first. Then Insert page puts a page in it.", "error");
    return;
  }
  const where = whereOf(chosen);
  const caretAt = kept ? kept.caret : chosen.value.length;
  // Focus picks the note, and picking repaints the list: wait for it, then type into the field on screen.
  chosen.focus();
  await new Promise((done) => window.setTimeout(done, 80));
  const field = fieldOf(where);
  if (!field) return;
  const caret = Math.min(caretAt, field.value.length);
  field.focus();
  setValue(field, `${field.value.slice(0, caret)}{${field.value.slice(caret)}`, caret + 1);
  start(field, caret, true);
}

let installed = false;

/** Once, from main.ts. */
export function installNoteRefPicker(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("input", onInput);
  document.addEventListener("focusout", (event) => {
    if (!isNoteField(event.target)) return;
    last = { ...whereOf(event.target), caret: event.target.selectionStart };
    // A repaint swaps the field and puts the caret back; only a real move away closes the list.
    if (open) window.setTimeout(() => open && document.activeElement !== fieldOf(open) && close(true), 60);
  });
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest<HTMLElement>("[data-nl-insert-ref]");
    if (button) void insertFromButton(button);
  });
  // A click in the note away from the "{" closes the list.
  document.addEventListener("selectionchange", () => {
    if (open && document.activeElement === fieldOf(open) && query() === null) close(false);
  });
  window.addEventListener("resize", place);
}

/** For tests and the walk: whether the list is up. */
export function notePickerOpen(): boolean {
  return open !== null;
}
