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
import { MIN_NOTES_HEIGHT_IN, MIN_NOTES_WIDTH_IN } from "../document/notes.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { PX_PER_IN } from "./camera.ts";
import type { NoteRefHost } from "../document/note-refs.ts";
import { notePrintsHtml, notesLibraryHtml } from "./notes-library-pane.ts";
import { notesLiveHtml } from "./notes-live-pane.ts";
import { noteFieldHtml } from "./note-chips.ts";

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
        <p class="nl-empty">This Sheet has no Notes frame yet.</p>
        <div class="nl-actions"><button type="button" class="p-btn" data-forward="[data-add-notes]">Place Notes frame</button></div>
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
          ${noteFieldHtml(input.refs, note.text, `<textarea class="nl-text" data-nl-text="${escapeAttr(note.id)}" rows="1" spellcheck="true" placeholder="Type note ${note.number}" aria-label="Note ${note.number}">${escapeAttr(note.text)}</textarea>`)}
          <span class="nl-count num" title="${markers} marker${markers === 1 ? "" : "s"} point here">${markers}</span>
        </div>${notePrintsHtml(input.refs, note.text)}`;
    })
    .join("");
  const pending = input.pendingMarkerNoteId !== null;
  const pendingNumber = frame.notes.find((note) => note.id === input.pendingMarkerNoteId)?.number ?? "";
  const pickedNumber = frame.notes.find((note) => note.id === pickedId)?.number ?? null;
  const options = frame.notes
    .map((note) => `<option value="${escapeAttr(note.id)}">${note.number}. ${escapeAttr(note.text.slice(0, 40))}</option>`)
    .join("");
  const retarget =
    input.sheet.markers.length > 0 && options
      ? `<label class="p-row nl-retarget"><span class="p-label">Retarget</span><span class="pp-select"><select data-retarget-marker aria-label="Point the selected Marker at">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>`
      : "";
  return `
    <div class="nl" data-notes-list>
      <div class="nl-rows">${rows || `<p class="nl-empty">No notes yet.</p>`}</div>
      <div class="nl-actions">
        <button type="button" class="p-btn" data-nl-add>Add note</button>
        <button type="button" class="p-btn" data-nl-insert-ref title="Put a page's live number in the note, like {sheet:riser}. Or type { in a note.">Insert page</button>
        <button type="button" class="p-btn ${pending ? "is-on" : ""}" data-forward="[data-place-marker]" aria-pressed="${pending}">${pending ? `Marking note ${pendingNumber} · Esc stops` : pickedNumber ? `Place marker for note ${pickedNumber}` : "Place marker"}</button>
        <label class="p-check nl-puff"><input type="checkbox" data-pending-puff ${input.pendingMarkerPuff ? "checked" : ""} /><span>Puff</span></label>
        <button type="button" class="p-btn" data-nl-delete title="Delete this Sheet's Notes frame and its Markers">Delete Notes frame</button>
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
    return `<button type="button" class="secondary" data-add-notes>Notes</button>`;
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
      <button type="button" class="secondary" data-toggle-chrome="notes" aria-expanded="${input.menuOpen ? "true" : "false"}">Notes</button>
      <div class="popover notes-popover" ${input.menuOpen ? "" : "hidden"}>
        <div class="notes-tools">
          <button type="button" class="secondary" data-add-note-item>Add Note</button>
          <button type="button" class="${pending ? "" : "secondary"}" data-place-marker aria-pressed="${pending ? "true" : "false"}">${pending ? "Click the Viewport" : "Place Marker"}</button>
          <label class="puff-field">
            <input type="checkbox" data-pending-puff ${input.pendingMarkerPuff || selectedMarker?.puff ? "checked" : ""} />
            Puff
          </label>
          ${
            selectedNote
              ? `<p class="selected-note">Note ${selectedNote.number}</p>
                 <button type="button" class="secondary" data-delete-note>Delete Note</button>`
              : ""
          }
          ${
            selectedMarker
              ? `<label class="retarget-field">Retarget
                   <select data-retarget-marker>${options}</select>
                 </label>
                 <button type="button" class="secondary" data-delete-marker>Delete Marker</button>`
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
}): string {
  if (input.hidden) {
    return "";
  }
  const selectedId = highlightedNoteId(input.selection, input.markers);
  const items = input.frame.notes
    .map((note) => {
      const selected = note.id === selectedId;
      // The paper shows what prints ("See C01"); a click in the note shows what he typed ("{sheet:riser}").
      const shown = input.words ? input.words(note.text) : note.text;
      const raw = shown === note.text ? "" : ` data-note-raw="${escapeAttr(note.text)}" data-note-shown="${escapeAttr(shown)}" title="Prints: ${escapeAttr(shown)}"`;
      return `
        <li class="notes-item ${selected ? "is-selected" : ""}" data-note-id="${escapeAttr(note.id)}">
          <span class="notes-index">
            <input class="notes-number" data-note-number type="text" inputmode="numeric" value="${note.number}" aria-label="Note number" />
            <span aria-hidden="true">.</span>
          </span>
          ${noteFieldHtml(undefined, shown, `<textarea class="notes-text" data-note-text rows="2" aria-label="Note ${note.number}"${raw}>${escapeAttr(shown)}</textarea>`, "notes-field")}
        </li>`;
    })
    .join("");
  return `
    <div class="notes-frame ${input.pendingMarker ? "is-passive" : ""}" data-notes-frame style="left:${input.frame.xIn * input.pxPerIn}px;top:${input.frame.yIn * input.pxPerIn}px;width:${input.frame.widthIn * input.pxPerIn}px;height:${input.frame.heightIn * input.pxPerIn}px">
      <p class="notes-heading" data-notes-move>${NOTES_HEADING}</p>
      <ol class="notes-list">${items}</ol>
      <button type="button" class="notes-resize" data-notes-resize aria-label="Resize Notes"></button>
    </div>`;
}

function markerSvg(marker: Marker, number: number | null, selected: boolean): string {
  const puff = marker.puff
    ? `<ellipse class="marker-puff" cx="16" cy="16" rx="15" ry="12" />`
    : "";
  const label = number === null ? "?" : String(number);
  return `
    <svg class="marker-svg ${selected ? "is-selected" : ""} ${marker.puff ? "has-puff" : ""}" viewBox="0 0 40 32" aria-hidden="true">
      ${puff}
      <polygon class="marker-triangle" points="6,26 16,4 26,26" />
      <text class="marker-number" data-marker-number x="30" y="22">${escapeAttr(label)}</text>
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
        <button type="button" class="marker-mark ${selected ? "is-selected" : ""}" data-marker-id="${escapeAttr(marker.id)}" style="left:${left}px;top:${top}px">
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
  onResizeNotes: (widthIn: number, heightIn: number) => void;
}): void {
  const frame = input.root.querySelector<HTMLElement>("[data-notes-frame]");
  if (!frame || !input.sheet.notes) {
    return;
  }

  frame.querySelectorAll<HTMLElement>("[data-note-id]").forEach((row) => {
    const noteId = row.dataset.noteId;
    if (!noteId) {
      return;
    }
    row.addEventListener("pointerdown", (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        // The field's own focus picks the note. Picking it here repainted the
        // row before the caret landed, so the first click on a note typed nowhere.
        return;
      }
      input.onSelectNote(noteId);
    });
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

  let moving = false;
  let resizing = false;
  let grabX = 0;
  let grabY = 0;
  let live = {
    xIn: input.sheet.notes.xIn,
    yIn: input.sheet.notes.yIn,
    widthIn: input.sheet.notes.widthIn,
    heightIn: input.sheet.notes.heightIn,
  };

  const applyBox = (xIn: number, yIn: number, widthIn: number, heightIn: number): void => {
    // Inside the drawing area, clear of the title block, as the document keeps it (notes-fit.ts).
    const area = viewportBoxInches(input.sheet);
    const nextWidth = Math.min(Math.max(widthIn, MIN_NOTES_WIDTH_IN), area.w);
    const nextHeight = Math.min(Math.max(heightIn, MIN_NOTES_HEIGHT_IN), area.h);
    const nextX = Math.min(Math.max(xIn, area.x), area.x + area.w - nextWidth);
    const nextY = Math.min(Math.max(yIn, area.y), area.y + area.h - nextHeight);
    live = { xIn: nextX, yIn: nextY, widthIn: nextWidth, heightIn: nextHeight };
    frame.style.left = `${nextX * PX_PER_IN}px`;
    frame.style.top = `${nextY * PX_PER_IN}px`;
    frame.style.width = `${nextWidth * PX_PER_IN}px`;
    frame.style.height = `${nextHeight * PX_PER_IN}px`;
  };

  frame.querySelector("[data-notes-move]")?.addEventListener("pointerdown", (event) => {
    if (!(event instanceof PointerEvent) || event.button !== 0 || input.locked) {
      return;
    }
    const origin = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
    moving = true;
    grabX = origin.xIn - live.xIn;
    grabY = origin.yIn - live.yIn;
    frame.classList.add("is-moving");
    frame.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });

  frame.querySelector("[data-notes-resize]")?.addEventListener("pointerdown", (event) => {
    if (!(event instanceof PointerEvent) || event.button !== 0 || input.locked) {
      return;
    }
    resizing = true;
    frame.classList.add("is-resizing");
    frame.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });

  frame.addEventListener("pointermove", (event) => {
    if (!moving && !resizing) {
      return;
    }
    const point = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
    if (moving) {
      const xIn = point.xIn - grabX;
      const yIn = point.yIn - grabY;
      applyBox(xIn, yIn, live.widthIn, live.heightIn);
      input.onMoveNotes(xIn, yIn);
      return;
    }
    const widthIn = point.xIn - live.xIn;
    const heightIn = point.yIn - live.yIn;
    applyBox(live.xIn, live.yIn, widthIn, heightIn);
    input.onResizeNotes(widthIn, heightIn);
  });

  const endDrag = (): void => {
    if (moving) {
      moving = false;
      frame.classList.remove("is-moving");
    }
    if (resizing) {
      resizing = false;
      frame.classList.remove("is-resizing");
    }
  };
  frame.addEventListener("pointerup", endDrag);
  frame.addEventListener("pointercancel", endDrag);
}

export function notesHint(input: {
  hasNotes: boolean;
  pendingMarker: boolean;
  focus: string;
}): string {
  if (input.pendingMarker) {
    return "Notes · Click the Viewport to drop a Marker · Esc cancels";
  }
  if (input.hasNotes && input.focus === "sheet") {
    return "Sheet · Drag “Note:” to move the frame · Drag a corner to resize · Place Markers in the Viewport";
  }
  return "";
}

export function selectedNoteOf(sheet: Sheet, selection: PlotSelection): Note | undefined {
  const noteId = highlightedNoteId(selection, sheet.markers);
  return noteId ? sheet.notes?.notes.find((note) => note.id === noteId) : undefined;
}
