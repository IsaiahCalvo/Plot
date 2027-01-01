import { isLayerHidden } from "../document/layers.ts";
import {
  highlightedMarkerIds,
  highlightedNoteId,
  markerNumber,
  NOTES_HEADING,
  type Marker,
  type Note,
  type NotesFrame,
  type PlotDocument,
  type PlotSelection,
  type Sheet,
} from "../document/model.ts";
import { NOTES_LAYOUT } from "../document/notes-layout.ts";
import { notesBackingBox } from "../document/print-notes.ts";
import { bindNotesDrag, notesHandlesHtml } from "./notes-handles.ts";
import { ensurePaperFontsOnScreen } from "./paper-fonts-screen.ts";
import type { NoteRefHost } from "../document/note-refs.ts";
import { notePrintsHtml, notesLibraryHtml } from "./notes-library-pane.ts";
import { notesLiveHtml } from "./notes-live-pane.ts";
import { noteFieldHtml } from "./note-chips.ts";
import { deskFade, fadeCss } from "../document/layer-fade.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * The Notes panel list for W1's left panel: 28 px rows (number, first line,
 * marker count), then the verbs as 28 px secondary buttons. It reuses the
 * `data-*` names `desk.ts` binds (`data-add-notes` is forwarded to the one
 * bound control, since the dock carries it too).
 */
export function renderNotesListHtml(input: {
  sheet: Sheet;
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
  selectedNoteId?: string | null;
  /** The job, to show what a note's live references print (note-refs.ts). */
  refs?: NoteRefHost;
}): string {
  const frame = input.sheet.notes;
  if (!frame) {
    return `
      <div class="nl" data-notes-list>
        <p class="nl-empty">This Page has no Keynotes frame yet.</p>
        <div class="nl-actions"><button type="button" class="p-btn" data-forward="[data-add-notes]">Place Keynotes frame</button></div>
      </div>`;
  }
  const pickedId = input.selectedNoteId ?? null;
  // Each row is the note itself, typed in place like a list in Word or Survey:
  // Enter goes to the next note (a new one after the last), Backspace on an
  // empty note removes it, the arrows walk the list. src/sheet/notes-list-bind.ts.
  const rows = frame.notes
    .map((note) => {
      const markers = input.sheet.markers.filter((marker) => marker.noteId === note.id).length;
      const picked = note.id === pickedId;
      return `
        <div class="nl-row ${picked ? "is-picked" : ""}" data-note-row="${escapeAttr(note.id)}">
          <span class="nl-num num">${note.number}</span>
          ${noteFieldHtml(input.refs, note.text, `<textarea class="nl-text" data-kind="text" data-nl-text="${escapeAttr(note.id)}" rows="1" spellcheck="true" placeholder="Type keynote ${note.number}" aria-label="Keynote ${note.number}">${escapeAttr(note.text)}</textarea>`)}
          <span class="nl-count num" ${markers ? `title="Placed ${markers} time${markers === 1 ? "" : "s"} on the plan"` : `aria-hidden="true"`}>${markers || ""}</span>
        </div>${notePrintsHtml(input.refs, note.text, input.sheet)}`;
    })
    .join("");
  const pending = input.pendingMarkerNoteId !== null;
  const pendingNumber = frame.notes.find((note) => note.id === input.pendingMarkerNoteId)?.number ?? "";
  // A blank picked note takes no Marker: the button names the note typed last above it (togglePlaceMarker).
  const pickedAt = frame.notes.findIndex((note) => note.id === pickedId);
  const pickedNote = pickedAt < 0 ? undefined : frame.notes[pickedAt]!.text.trim() ? frame.notes[pickedAt] : frame.notes.slice(0, pickedAt).reverse().find((note) => note.text.trim()) ?? frame.notes[pickedAt];
  const pickedNumber = pickedNote?.number ?? null;
  const options = frame.notes
    .map((note) => `<option value="${escapeAttr(note.id)}">${note.number}. ${escapeAttr(note.text.slice(0, 40))}</option>`)
    .join("");
  const retarget =
    input.sheet.markers.length > 0 && options
      ? `<label class="p-row nl-retarget"><span class="p-label" title="The numbered keynote the picked one shows">Keynote for</span><span class="pp-select"><select data-retarget-marker aria-label="Point the selected Keynote at">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>`
      : "";
  return `
    <div class="nl" data-notes-list>
      <div class="nl-rows">${rows || `<p class="nl-empty">No keynotes yet.</p>`}</div>
      <div class="nl-actions">
        <button type="button" class="p-btn" data-nl-add>Add keynote</button>
        <button type="button" class="p-btn" data-nl-insert-ref title="Put a page's live number in the keynote, like {sheet:riser}. Or type { in a keynote.">Insert page</button>
        <button type="button" class="p-btn ${pending ? "is-on" : ""}" data-forward="[data-place-marker]" aria-pressed="${pending}">${pending ? `Placing keynote ${pendingNumber} · Esc stops` : pickedNumber ? `Place keynote ${pickedNumber}` : "Place keynote"}</button>
        <label class="p-check nl-puff" title="Draw a cloud around the keynote, to make it stand out on a busy plan"><input type="checkbox" data-pending-puff ${input.pendingMarkerPuff ? "checked" : ""} /><span>Cloud around it</span></label>
        <button type="button" class="p-btn" data-nl-delete title="Delete this Page's Keynotes frame and the Keynotes placed on the plan">Delete Keynotes frame</button>
      </div>
      ${retarget}
      ${notesLiveHtml()}
      ${notesLibraryHtml(input.sheet, pickedId)}
    </div>`;
}

function firstLine(text: string): string {
  const line = text.split(/\r?\n/, 1)[0]?.trim() ?? "";
  return line.length > 0 ? line : "empty";
}

export function renderNotesToolsHtml(input: {
  sheet: Sheet;
  selection: PlotSelection;
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
  menuOpen?: boolean;
}): string {
  if (!input.sheet.notes) {
    return `<button type="button" class="secondary" data-add-notes>Keynotes</button>`;
  }
  const selection = input.selection;
  const noteId = highlightedNoteId(selection, input.sheet.markers);
  const selectedNote = noteId ? input.sheet.notes.notes.find((note) => note.id === noteId) : undefined;
  const selectedMarker =
    selection.kind === "marker" && selection.sheetId === input.sheet.id
      ? input.sheet.markers.find((marker) => marker.id === selection.markerId)
      : selection.kind === "pick"
        ? input.sheet.markers.find((marker) =>
            selection.items.some((item) => item.kind === "marker" && item.id === marker.id),
          )
        : undefined;
  const pending = input.pendingMarkerNoteId !== null;
  const options = input.sheet.notes.notes
    .map((note) => {
      const current = selectedMarker?.noteId === note.id ? "selected" : "";
      return `<option value="${escapeAttr(note.id)}" ${current}>${note.number} · ${escapeAttr(firstLine(note.text))}</option>`;
    })
    .join("");
  return `
    <div class="tool-menu notes-menu" data-notes-menu>
      <button type="button" class="secondary" data-toggle-chrome="notes" aria-expanded="${input.menuOpen ? "true" : "false"}">Keynotes</button>
      <div class="popover notes-popover" ${input.menuOpen ? "" : "hidden"}>
        <div class="notes-tools">
          <button type="button" class="secondary" data-add-note-item>Add Keynote</button>
          <button type="button" class="${pending ? "" : "secondary"}" data-place-marker aria-pressed="${pending ? "true" : "false"}">${pending ? "Click the Viewport" : "Place Keynote"}</button>
          <label class="puff-field">
            <input type="checkbox" data-pending-puff ${input.pendingMarkerPuff || selectedMarker?.puff ? "checked" : ""} />
            Cloud around it
          </label>
          ${
            selectedNote
              ? `<p class="selected-note">Keynote ${selectedNote.number}</p>
                 <button type="button" class="secondary" data-delete-note>Delete Keynote</button>`
              : ""
          }
          ${
            selectedMarker
              ? `<label class="retarget-field">Retarget
                   <select data-retarget-marker>${options}</select>
                 </label>
                 <button type="button" class="secondary" data-delete-marker>Delete placed Keynote</button>`
              : ""
          }
        </div>
      </div>
    </div>`;
}

export function renderNotesFrameHtml(input: {
  frame: NotesFrame;
  markers: readonly Marker[];
  selection: PlotSelection;
  pxPerIn: number;
  pendingMarker?: boolean;
  hidden?: boolean;
  /** A note's words as they print: its live references read now (note-refs.ts). */
  words?: (text: string) => string;
  /** The plan prints under the frame, so the words sit on white, as on paper (notesNeedBacking). */
  backing?: boolean;
  /** The Sheet's frame, paper inches: the backing stays inside its line. */
  view?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
}): string {
  if (input.hidden) {
    return "";
  }
  const selectedId = highlightedNoteId(input.selection, input.markers);
  const items = input.frame.notes
    .map((note) => {
      const selected = note.id === selectedId;
      const keyed = input.markers.some((marker) => marker.noteId === note.id);
      // The paper shows what prints ("See C01"); a click in the note shows what he typed ("{sheet:riser}").
      const shown = input.words ? input.words(note.text) : note.text;
      const raw = shown === note.text ? "" : ` data-note-raw="${escapeAttr(note.text)}" data-note-shown="${escapeAttr(shown)}" title="Prints: ${escapeAttr(shown)}"`;
      return `
        <li class="notes-item ${selected ? "is-selected" : ""}" data-note-id="${escapeAttr(note.id)}">
          <span class="notes-index ${keyed ? "is-keyed" : ""}">
            <input class="notes-number" data-note-number data-kind="whole" type="text" inputmode="numeric" value="${note.number}" aria-label="Keynote number" />
            <span aria-hidden="true">.</span>
          </span>
          ${noteFieldHtml(undefined, shown, `<textarea class="notes-text" data-kind="text" data-note-text rows="1" aria-label="Keynote ${note.number}"${raw}>${escapeAttr(shown)}</textarea>`, "notes-field")}
        </li>`;
    })
    .join("");
  const L = NOTES_LAYOUT;
  // One layout for screen and paper (notes-layout.ts): draw.css reads these sizes, in paper inches.
  const vars = `--nt-size:${L.textIn}in;--nt-line:${L.lineIn}in;--nt-head:${L.headPitchIn - L.lineIn}in;--nt-num:${L.numberIndentIn}in;--nt-text:${L.textIndentIn - L.numberIndentIn}in;--nt-pad:${L.padIn}in`;
  // The frame wears its grips only when the frame or a note in it is picked. A picked Keynote
  // symbol on the plan lights its note's row, not the whole frame (D#6: the frame jumped into
  // selection after each Keynote drop).
  const frameNoteId =
    input.selection.kind === "note"
      ? input.selection.noteId
      : input.selection.kind === "pick"
        ? (input.selection.items.find((item) => item.kind === "note")?.id ?? null)
        : null;
  const picked = frameNoteId !== null && input.frame.notes.some((note) => note.id === frameNoteId);
  const box = input.backing ? notesBackingBox(input.frame, input.words, input.view) : null;
  const px = input.pxPerIn;
  const backing = box
    ? `<div class="notes-backing" data-notes-backing aria-hidden="true" style="left:${(box.xIn - input.frame.xIn) * px}px;top:${(box.yIn - input.frame.yIn) * px}px;width:${box.widthIn * px}px;height:${box.heightIn * px}px"></div>`
    : "";
  return `
    <div class="notes-frame ${input.pendingMarker ? "is-passive" : ""} ${picked ? "is-picked" : ""}" data-notes-frame data-kit-box data-notes-move style="left:${input.frame.xIn * input.pxPerIn}px;top:${input.frame.yIn * input.pxPerIn}px;width:${input.frame.widthIn * input.pxPerIn}px;height:${input.frame.heightIn * input.pxPerIn}px;${vars}${fadeCss(deskFade(input.frame.layerId))}">
      ${backing}<p class="notes-heading">${NOTES_HEADING}</p>
      <ol class="notes-list">${items}</ol>
      ${notesHandlesHtml()}
    </div>`;
}

/** A keyed note mark, as it prints (print-markers.ts): the note's number in an oval just above the Marker's point. */
function markerSvg(marker: Marker, number: number | null, selected: boolean): string {
  const puff = marker.puff
    ? `<ellipse class="marker-puff" cx="16" cy="13.5" rx="15.3" ry="12" />`
    : "";
  const label = number === null ? "?" : String(number);
  return `
    <svg class="marker-svg ${selected ? "is-selected" : ""} ${marker.puff ? "has-puff" : ""}" viewBox="0 0 40 32" aria-hidden="true">
      ${puff}
      <ellipse class="marker-oval" cx="16" cy="13.5" rx="10.9" ry="7.6" />
      <text class="marker-number" data-marker-number x="16" y="17.1" text-anchor="middle">${escapeAttr(label)}</text>
    </svg>`;
}

export function renderMarkerLayerHtml(input: {
  sheet: Sheet;
  selection: PlotSelection;
  pxPerIn: number;
}): string {
  const highlighted = new Set(highlightedMarkerIds(input.selection, input.sheet.markers));
  const marks = input.sheet.markers
    .filter((marker) => !isLayerHidden(input.sheet.layerStates, marker.layerId))
    .map((marker) => {
      const selected = highlighted.has(marker.id);
      const left = marker.xIn * input.pxPerIn;
      const top = marker.yIn * input.pxPerIn;
      return `
        <button type="button" class="marker-mark ${selected ? "is-selected" : ""}" data-marker-id="${escapeAttr(marker.id)}" style="left:${left}px;top:${top}px${fadeCss(deskFade(marker.layerId))}">
          ${markerSvg(marker, markerNumber(input.sheet.notes, marker), selected)}
        </button>`;
    })
    .join("");
  return `<div class="marker-layer" data-marker-layer>${marks}</div>`;
}

export function paperInchesFromClient(paper: HTMLElement, sheet: Sheet, clientX: number, clientY: number): {
  xIn: number;
  yIn: number;
} {
  const rect = paper.getBoundingClientRect();
  const width = rect.width || 1;
  const height = rect.height || 1;
  return {
    xIn: ((clientX - rect.left) / width) * sheet.template.paper.widthIn,
    yIn: ((clientY - rect.top) / height) * sheet.template.paper.heightIn,
  };
}

/** Screen px to a paper inch, as the paper stands on the desk now. */
export function paperPxPerIn(paper: HTMLElement, sheet: Sheet): number {
  return (paper.getBoundingClientRect().width || 1) / sheet.template.paper.widthIn;
}

export function syncMarkerNumbers(root: HTMLElement, sheet: Sheet): void {
  root.querySelectorAll<HTMLElement>("[data-marker-id]").forEach((node) => {
    const id = node.dataset.markerId;
    const marker = sheet.markers.find((item) => item.id === id);
    const label = node.querySelector("[data-marker-number]");
    if (!marker || !label) {
      return;
    }
    const number = markerNumber(sheet.notes, marker);
    label.textContent = number === null ? "?" : String(number);
  });
}

export function bindNotesFrame(input: {
  root: HTMLElement;
  paper: HTMLElement;
  sheet: Sheet;
  locked?: boolean;
  onSelectNote: (noteId: string | null) => void;
  onEditNote: (noteId: string, patch: { number?: number; text?: string }) => void;
  onMoveNotes: (xIn: number, yIn: number) => void;
  onResizeNotes: (box: { xIn: number; yIn: number; widthIn: number; heightIn: number }) => void;
}): void {
  const frame = input.root.querySelector<HTMLElement>("[data-notes-frame]");
  if (!frame || !input.sheet.notes) {
    return;
  }
  // The PDF's own face (Liberation Sans) on a PC without Arial, so screen and paper wrap alike.
  ensurePaperFontsOnScreen();

  frame.querySelectorAll<HTMLElement>("[data-note-id]").forEach((row) => {
    const noteId = row.dataset.noteId;
    if (!noteId) {
      return;
    }
    // A press on the row drags the box (notes-handles.ts); a click types in the
    // note, and the field's own focus picks it.
    const numberField = row.querySelector<HTMLInputElement>("[data-note-number]");
    numberField?.addEventListener("change", () => {
      const number = Number(numberField.value);
      input.onEditNote(noteId, { number });
    });
    const textField = row.querySelector<HTMLTextAreaElement>("[data-note-text]");
    textField?.addEventListener("input", () => {
      input.onEditNote(noteId, { text: textField.value });
    });
    textField?.addEventListener("focus", () => {
      // A live reference: edit the words he typed, not the number it prints.
      const raw = textField.dataset.noteRaw;
      if (raw !== undefined && textField.value === textField.dataset.noteShown) textField.value = raw;
      input.onSelectNote(noteId);
    });
    textField?.addEventListener("blur", () => {
      const raw = textField.dataset.noteRaw;
      if (raw !== undefined && textField.value === raw && textField.dataset.noteShown !== undefined) textField.value = textField.dataset.noteShown;
    });
    numberField?.addEventListener("focus", () => {
      input.onSelectNote(noteId);
      numberField.select();
    });
  });

  bindNotesDrag({
    frame,
    paper: input.paper,
    sheet: input.sheet,
    locked: input.locked,
    onMove: input.onMoveNotes,
    onResize: input.onResizeNotes,
  });
}

export function notesHint(input: {
  hasNotes: boolean;
  pendingMarker: boolean;
  focus: string;
}): string {
  if (input.pendingMarker) {
    return "Keynotes · Click the Viewport to drop a Keynote · Esc cancels";
  }
  if (input.hasNotes && input.focus === "sheet") {
    return "Page · Drag the keynotes to move them · Drag a side or corner to resize · Place Keynotes in the Viewport";
  }
  return "";
}

export function selectedNoteOf(sheet: Sheet, selection: PlotSelection): Note | undefined {
  const noteId = highlightedNoteId(selection, sheet.markers);
  return noteId ? sheet.notes?.notes.find((note) => note.id === noteId) : undefined;
}
