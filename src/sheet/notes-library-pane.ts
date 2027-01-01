import type { PlotAction } from "../document/model.ts";
import { badRefWords, draftRefWords, hasNoteRefs, resolveNoteText, type NoteFrom, type NoteRefHost } from "../document/note-refs.ts";
import { allSheets, type Sheet } from "../document/sheet.ts";
import { currentDocument, repaintApp, showStatus } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { libraryNotes, loadNotesLibrary, onNotesLibraryChange, removeNoteFromLibrary, saveNoteToLibrary } from "./notes-library-client.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/**
 * The Notes pane's two slice 15 pieces: under a note with a live reference,
 * what it prints (or why it can't find its page); and the EDC notes library,
 * to drop a standard note on this Sheet by name or save one for every job.
 */

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** "Prints: See C01 for ..." under a note with a reference; a warning when one finds nothing. */
export function notePrintsHtml(host: NoteRefHost | undefined, text: string, from?: NoteFrom): string {
  if (!host || !hasNoteRefs(text)) return "";
  const { text: shown, bad, drafts } = resolveNoteText(host, text, from);
  const warn = bad.map((token) => `<p class="nl-prints is-warn" role="status">${esc(badRefWords(host, token))}</p>`).join("");
  const draft = drafts.map((item) => `<p class="nl-prints is-warn" role="status" data-nl-draft-ref>${esc(draftRefWords(item.token, item.sheet))}</p>`).join("");
  return `<p class="nl-prints"><span class="nl-prints-label">Prints:</span> ${esc(shown)}</p>${warn}${draft}`;
}

const REMOVE_TIP = "Remove the picked keynote from your library";
const KEEP_TIP = "Plot's own keynotes stay. Pick a keynote you saved to remove it.";

/** Remove works on a note he saved, not on one Plot ships. */
function syncRemove(select: HTMLSelectElement): void {
  const remove = select.closest("[data-notes-library]")?.querySelector<HTMLButtonElement>("[data-nl-lib-remove]");
  if (!remove) return;
  const mine = select.selectedOptions[0]?.hasAttribute("data-mine") ?? false;
  remove.disabled = !mine;
  remove.title = mine ? REMOVE_TIP : KEEP_TIP;
}

/** The library block under the list: pick a note and Add, or save the picked note by name. */
export function notesLibraryHtml(sheet: Sheet, pickedNoteId: string | null): string {
  const frame = sheet.notes;
  if (!frame) return "";
  const notes = libraryNotes();
  const options = notes.map((note) => `<option value="${esc(note.name)}" title="${esc(note.text)}" ${note.mine ? "data-mine" : ""}>${esc(note.name)}${note.mine ? " (yours)" : ""}</option>`).join("");
  // Plot's own notes stay, so Remove only works on one you saved (control sweep 6: it pressed and refused).
  const removable = Boolean(notes[0]?.mine);
  const picked = frame.notes.find((note) => note.id === pickedNoteId);
  const save = picked?.text.trim()
    ? `<div class="nl-lib-row"><label class="pp-input nl-lib-name"><input type="text" data-kind="name" data-nl-lib-name spellcheck="false" autocomplete="off" maxlength="60" placeholder="Name, like Field verify" aria-label="Name for keynote ${picked.number} in the library" /></label><button type="button" class="p-btn" data-nl-lib-save="${esc(picked.id)}">Save keynote ${picked.number}</button></div>`
    : `<p class="nl-hint">Pick a keynote to save it to the library.</p>`;
  return `
    <div class="nl-lib" data-notes-library data-sheet-id="${esc(sheet.id)}">
      <p class="nl-lib-head">Keynotes library</p>
      <div class="nl-lib-row"><span class="pp-select nl-lib-pick"><select data-nl-lib-pick aria-label="A keynote from the library">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span><button type="button" class="p-btn" data-nl-lib-add>Add</button><button type="button" class="p-btn" data-nl-lib-remove title="${removable ? REMOVE_TIP : KEEP_TIP}" ${removable ? "" : "disabled"}>Remove</button></div>
      ${save}
    </div>`;
}

/** The steps that put a library note on a Sheet: into its lone empty note, else after the last. */
export function libraryNoteSteps(sheet: Sheet, text: string): PlotAction[] {
  const frame = sheet.notes;
  if (!frame) return [{ type: "addNotes", sheetId: sheet.id }, { type: "addNoteItem", sheetId: sheet.id, text }];
  const lone = frame.notes.length === 1 && !frame.notes[0]!.text.trim() ? frame.notes[0]! : null;
  return lone ? [{ type: "editNote", sheetId: sheet.id, noteId: lone.id, text }] : [{ type: "addNoteItem", sheetId: sheet.id, text }];
}

async function onClick(event: MouseEvent): Promise<void> {
  const target = event.target instanceof Element ? event.target : null;
  const box = target?.closest<HTMLElement>("[data-notes-library]");
  if (!box || !target) return;
  const say = (message: string, kind: "ok" | "error" = "ok"): void => showStatus.peek()?.(message, kind);
  const pick = box.querySelector<HTMLSelectElement>("[data-nl-lib-pick]")?.value ?? "";
  if (target.closest("[data-nl-lib-add]")) {
    const doc = currentDocument.peek()?.();
    const sheet = doc?.sections.flatMap((section) => section.sheets).find((item) => item.id === box.dataset.sheetId);
    const note = libraryNotes().find((item) => item.name === pick);
    if (!sheet || !note) return say("Pick a keynote from the library first", "error");
    const [step] = libraryNoteSteps(sheet, note.text);
    if (step) panelAction.peek()?.(step, `Added ${note.name}`);
    return;
  }
  const saveButton = target.closest<HTMLElement>("[data-nl-lib-save]");
  if (saveButton) {
    const doc = currentDocument.peek()?.();
    const sheet = doc?.sections.flatMap((section) => section.sheets).find((item) => item.id === box.dataset.sheetId);
    const note = sheet?.notes?.notes.find((item) => item.id === saveButton.dataset.nlLibSave);
    const name = box.querySelector<HTMLInputElement>("[data-nl-lib-name]")?.value ?? "";
    if (!note) return;
    try {
      await saveNoteToLibrary(name, note.text);
      say(`Saved "${name.trim()}" to the keynotes library`);
    } catch (error) {
      say(failureWords("Plot can't save the keynotes library", error), "error");
    }
    return;
  }
  if (target.closest("[data-nl-lib-remove]")) {
    try {
      await removeNoteFromLibrary(pick);
      say(`Removed "${pick}" from your library`);
    } catch (error) {
      say(failureWords("Plot can't save the keynotes library", error), "error");
    }
  }
}

let installed = false;

/** Once, from main.ts: load the library and listen for the pane's buttons. */
export function installNotesLibraryPane(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  void loadNotesLibrary();
  onNotesLibraryChange(() => repaintApp.peek()?.());
  document.addEventListener("click", (event) => void onClick(event));
  document.addEventListener("change", (event) => {
    if (event.target instanceof HTMLSelectElement && event.target.matches("[data-nl-lib-pick]")) syncRemove(event.target);
  });
  // What a note prints follows his typing: the list keeps its caret, so it does not repaint per key.
  document.addEventListener("input", (event) => {
    const field = event.target instanceof HTMLTextAreaElement && event.target.dataset.nlText !== undefined ? event.target : null;
    const doc = field ? currentDocument.peek()?.() : null;
    const row = field?.closest<HTMLElement>("[data-note-row]");
    if (!field || !doc || !row) return;
    let next = row.nextElementSibling;
    while (next?.classList.contains("nl-prints")) {
      const gone = next;
      next = next.nextElementSibling;
      gone.remove();
    }
    // On a campus "the riser" is the note's own building's riser page (bughunt 29).
    const from = allSheets(doc).find((sheet) => sheet.notes?.notes.some((note) => note.id === row.dataset.noteRow));
    row.insertAdjacentHTML("afterend", notePrintsHtml(doc, field.value, from));
  });
}
