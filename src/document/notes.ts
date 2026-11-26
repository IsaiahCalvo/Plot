import { LAYER_MARKERS, LAYER_NOTES } from "./layers.ts";
import type { PickItem } from "./select.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

export const NOTES_HEADING = "Note:" as const;

export const MIN_NOTES_WIDTH_IN = 1.6;
export const MIN_NOTES_HEIGHT_IN = 0.6;
export const NOTE_TEXT_MAX = 8000;

export const DEFAULT_NOTES_FRAME = {
  xIn: 26.2,
  yIn: 15.4,
  widthIn: 6.4,
  heightIn: 7.6,
} as const;

export type Note = {
  readonly id: string;
  readonly number: number;
  readonly text: string;
};

export type NotesFrame = {
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
  readonly layerId: string;
  readonly notes: readonly Note[];
  /**
   * True: he dragged the height, and it stays, growing only when the notes
   * need more. False: it follows the notes (notes-fit.ts). Absent only in a
   * file from before frames were fitted.
   */
  readonly manualHeight?: boolean;
  /**
   * True once he moved or resized the frame: Plot keeps his spot. False: Plot
   * keeps it in the corner with the most blank paper (sheet/notes-settle.ts).
   * Absent only in a file from before; the parser decides (wasPlottedSpot).
   */
  readonly placed?: boolean;
};

export type Marker = {
  readonly id: string;
  readonly noteId: string;
  readonly layerId: string;
  readonly xIn: number;
  readonly yIn: number;
  readonly puff: boolean;
};

export type PlotSelection =
  | { readonly kind: "none" }
  | { readonly kind: "note"; readonly sheetId: string; readonly noteId: string }
  | { readonly kind: "marker"; readonly sheetId: string; readonly markerId: string }
  | { readonly kind: "pick"; readonly sheetId: string; readonly items: readonly PickItem[] };

export class NotesError extends Error {
  readonly name = "NotesError";
}

function newId(): string {
  return crypto.randomUUID();
}

function requireFinite(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new NotesError(`${label} needs a number.`);
  }
  return value;
}

export function requireNoteNumber(value: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    throw new NotesError("Type a keynote number of 1 or more");
  }
  return value;
}

export function requireNoteText(value: string): string {
  if (typeof value !== "string") {
    throw new NotesError("Type the keynote as text.");
  }
  if (value.length > NOTE_TEXT_MAX) {
    throw new NotesError(`That keynote is too long. Keep it to ${NOTE_TEXT_MAX} characters.`);
  }
  return value;
}

export function emptySelection(): PlotSelection {
  return { kind: "none" };
}

export function emptyNotesFrame(paper: { widthIn: number; heightIn: number }): NotesFrame {
  const widthIn = Math.min(DEFAULT_NOTES_FRAME.widthIn, paper.widthIn);
  const heightIn = Math.min(DEFAULT_NOTES_FRAME.heightIn, paper.heightIn);
  const xIn = Math.max(0, Math.min(DEFAULT_NOTES_FRAME.xIn, paper.widthIn - widthIn));
  const yIn = Math.max(0, Math.min(DEFAULT_NOTES_FRAME.yIn, paper.heightIn - heightIn));
  return {
    xIn,
    yIn,
    widthIn,
    heightIn,
    layerId: LAYER_NOTES,
    notes: [{ id: newId(), number: 1, text: "" }],
    placed: false,
  };
}

export function nextNoteNumber(notes: readonly Note[]): number {
  return notes.length === 0 ? 1 : Math.max(...notes.map((note) => note.number)) + 1;
}

export function findNote(frame: NotesFrame | null | undefined, noteId: string): Note | undefined {
  return frame?.notes.find((note) => note.id === noteId);
}

export function requireNote(frame: NotesFrame | null | undefined, noteId: string): Note {
  const note = findNote(frame, noteId);
  if (!note) {
    throw new NotesError("That Keynote is not on this Page");
  }
  return note;
}

export function findMarker(markers: readonly Marker[], markerId: string): Marker | undefined {
  return markers.find((marker) => marker.id === markerId);
}

export function requireMarker(markers: readonly Marker[], markerId: string): Marker {
  const marker = findMarker(markers, markerId);
  if (!marker) {
    throw new NotesError("That Keynote symbol is not on this Page");
  }
  return marker;
}

export function markersOfNote(markers: readonly Marker[], noteId: string): Marker[] {
  return markers.filter((marker) => marker.noteId === noteId);
}

export function markerNumber(frame: NotesFrame | null | undefined, marker: Marker): number | null {
  return findNote(frame, marker.noteId)?.number ?? null;
}

/**
 * The numbers the issued sheet prints, by note id: the notes with words, in
 * list order, counted 1, 2, 3 with no gaps, as Schneider's lists run. A
 * blank note prints nothing and takes no number. The list and every SEE
 * NOTE marker read these, so they always agree on paper.
 */
export function printedNoteNumbers(frame: NotesFrame | null | undefined): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  const written = (frame?.notes ?? []).filter((note) => note.text.trim()).sort((a, b) => a.number - b.number);
  written.forEach((note, index) => out.set(note.id, index + 1));
  return out;
}

/** A Marker's number on paper (printedNoteNumbers); a blank or missing note reads as its own number, or null. */
export function printedMarkerNumber(frame: NotesFrame | null | undefined, marker: Marker): number | null {
  return printedNoteNumbers(frame).get(marker.noteId) ?? markerNumber(frame, marker);
}

export function highlightedNoteId(selection: PlotSelection, markers: readonly Marker[]): string | null {
  if (selection.kind === "note") {
    return selection.noteId;
  }
  if (selection.kind === "marker") {
    return findMarker(markers, selection.markerId)?.noteId ?? null;
  }
  if (selection.kind === "pick") {
    const note = selection.items.find((item) => item.kind === "note");
    if (note) {
      return note.id;
    }
    const marker = selection.items.find((item) => item.kind === "marker");
    return marker ? findMarker(markers, marker.id)?.noteId ?? null : null;
  }
  return null;
}

export function highlightedMarkerIds(selection: PlotSelection, markers: readonly Marker[]): string[] {
  const noteId = highlightedNoteId(selection, markers);
  if (!noteId) {
    return [];
  }
  return markersOfNote(markers, noteId).map((marker) => marker.id);
}

function clampNotesBox(
  paper: { widthIn: number; heightIn: number },
  box: { xIn: number; yIn: number; widthIn: number; heightIn: number },
): { xIn: number; yIn: number; widthIn: number; heightIn: number } {
  const widthIn = Math.min(Math.max(box.widthIn, MIN_NOTES_WIDTH_IN), paper.widthIn);
  const heightIn = Math.min(Math.max(box.heightIn, MIN_NOTES_HEIGHT_IN), paper.heightIn);
  const xIn = Math.min(Math.max(box.xIn, 0), paper.widthIn - widthIn);
  const yIn = Math.min(Math.max(box.yIn, 0), paper.heightIn - heightIn);
  return { xIn, yIn, widthIn, heightIn };
}

export function requireNotesOnPaper(
  sheet: Sheet,
  box: { xIn: number; yIn: number; widthIn: number; heightIn: number },
): { xIn: number; yIn: number; widthIn: number; heightIn: number } {
  requireFinite(box.xIn, "Keynotes X");
  requireFinite(box.yIn, "Keynotes Y");
  requireFinite(box.widthIn, "Keynotes width");
  requireFinite(box.heightIn, "Keynotes height");
  return clampNotesBox(sheet.template.paper, box);
}

export function requireViewportMarkerPoint(sheet: Sheet, xIn: number, yIn: number): { xIn: number; yIn: number } {
  if (typeof xIn !== "number" || !Number.isFinite(xIn) || typeof yIn !== "number" || !Number.isFinite(yIn)) {
    throw new NotesError("Drop the Keynote in the Viewport");
  }
  const box = viewportBoxInches(sheet);
  if (xIn < 0 || yIn < 0 || xIn > box.w || yIn > box.h) {
    throw new NotesError("Drop the Keynote in the Viewport");
  }
  return { xIn, yIn };
}

/**
 * Place the Notes frame. `at` is the spot the desk found in empty paper
 * (`notes-spot.ts`); without one (a script, an old caller) it takes the
 * standard spot at the foot of the drawing area beside the title block. Either
 * way it is kept whole on the paper and no smaller than a frame can be.
 */
export function addNotesOn(sheet: Sheet, at?: { xIn: number; yIn: number; widthIn: number; heightIn: number }): Sheet {
  if (sheet.notes) {
    throw new NotesError("This Page already has Keynotes");
  }
  const frame = emptyNotesFrame(sheet.template.paper);
  if (!at || ![at.xIn, at.yIn, at.widthIn, at.heightIn].every(Number.isFinite)) {
    return { ...sheet, notes: frame };
  }
  const paper = sheet.template.paper;
  const widthIn = Math.min(paper.widthIn, Math.max(MIN_NOTES_WIDTH_IN, at.widthIn));
  const heightIn = Math.min(paper.heightIn, Math.max(MIN_NOTES_HEIGHT_IN, at.heightIn));
  const xIn = Math.max(0, Math.min(at.xIn, paper.widthIn - widthIn));
  const yIn = Math.max(0, Math.min(at.yIn, paper.heightIn - heightIn));
  return { ...sheet, notes: { ...frame, xIn, yIn, widthIn, heightIn } };
}

export function addNoteItemOn(sheet: Sheet, text = ""): Sheet {
  if (!sheet.notes) {
    throw new NotesError("Add Keynotes to this Page first");
  }
  const note: Note = {
    id: newId(),
    number: nextNoteNumber(sheet.notes.notes),
    text: requireNoteText(text),
  };
  return { ...sheet, notes: { ...sheet.notes, notes: [...sheet.notes.notes, note] } };
}

export function editNoteOn(sheet: Sheet, input: { noteId: string; number?: number; text?: string }): Sheet {
  if (!sheet.notes) {
    throw new NotesError("This Page has no Keynotes");
  }
  requireNote(sheet.notes, input.noteId);
  return {
    ...sheet,
    notes: {
      ...sheet.notes,
      notes: sheet.notes.notes.map((note) => {
        if (note.id !== input.noteId) {
          return note;
        }
        return {
          ...note,
          number: input.number === undefined ? note.number : requireNoteNumber(input.number),
          text: input.text === undefined ? note.text : requireNoteText(input.text),
        };
      }),
    },
  };
}

export function deleteNoteOn(sheet: Sheet, noteId: string): Sheet {
  if (!sheet.notes) {
    throw new NotesError("This Page has no Keynotes");
  }
  const gone = requireNote(sheet.notes, noteId);
  const left = sheet.notes.notes.filter((note) => note.id !== noteId);
  // The notes after it close up, as a numbered list in Word does and as the sheet prints them
  // (bughunt 32: deleting note 2 left the panel reading 1, 3 while the PDF read 1, 2).
  const shared = left.some((note) => note.number === gone.number);
  const notes = shared ? left : left.map((note) => (note.number > gone.number ? { ...note, number: note.number - 1 } : note));
  return {
    ...sheet,
    notes: { ...sheet.notes, notes },
    markers: sheet.markers.filter((marker) => marker.noteId !== noteId),
  };
}

export function moveNotesOn(sheet: Sheet, xIn: number, yIn: number, auto = false): Sheet {
  if (!sheet.notes) {
    throw new NotesError("This Page has no Keynotes to move");
  }
  if (auto && sheet.notes.placed === true) {
    // He put it there; Plot does not move it again.
    return sheet;
  }
  const box = requireNotesOnPaper(sheet, {
    xIn,
    yIn,
    widthIn: sheet.notes.widthIn,
    heightIn: sheet.notes.heightIn,
  });
  return { ...sheet, notes: { ...sheet.notes, xIn: box.xIn, yIn: box.yIn, placed: !auto } };
}

/**
 * Resize the frame. With `at`, the top left moves too: a drag on the top or
 * left edge (or a corner other than the bottom right) keeps the far side still.
 */
export function resizeNotesOn(
  sheet: Sheet,
  widthIn: number,
  heightIn: number,
  at?: { xIn: number; yIn: number },
  auto = false,
): Sheet {
  if (!sheet.notes) {
    throw new NotesError("This Page has no Keynotes to resize");
  }
  if (auto && sheet.notes.placed === true) {
    // He put it there; Plot does not move or resize it again.
    return sheet;
  }
  const box = requireNotesOnPaper(sheet, {
    xIn: at?.xIn ?? sheet.notes.xIn,
    yIn: at?.yIn ?? sheet.notes.yIn,
    widthIn,
    heightIn,
  });
  const dragged = !auto && (Math.abs(box.heightIn - sheet.notes.heightIn) > 0.01 || sheet.notes.manualHeight === true);
  return {
    ...sheet,
    notes: { ...sheet.notes, xIn: box.xIn, yIn: box.yIn, widthIn: box.widthIn, heightIn: box.heightIn, manualHeight: dragged, placed: !auto },
  };
}

export function addMarkerOn(sheet: Sheet, input: { noteId: string; xIn: number; yIn: number; puff?: boolean }): Sheet {
  if (!sheet.notes) {
    throw new NotesError("Add Keynotes before you drop a Keynote");
  }
  requireNote(sheet.notes, input.noteId);
  const point = requireViewportMarkerPoint(sheet, input.xIn, input.yIn);
  const marker: Marker = {
    id: newId(),
    noteId: input.noteId,
    layerId: LAYER_MARKERS,
    xIn: point.xIn,
    yIn: point.yIn,
    puff: input.puff === true,
  };
  return { ...sheet, markers: [...sheet.markers, marker] };
}

export function retargetMarkerOn(sheet: Sheet, markerId: string, noteId: string): Sheet {
  if (!sheet.notes) {
    throw new NotesError("This Page has no Keynotes");
  }
  requireMarker(sheet.markers, markerId);
  requireNote(sheet.notes, noteId);
  return {
    ...sheet,
    markers: sheet.markers.map((marker) => (marker.id === markerId ? { ...marker, noteId } : marker)),
  };
}

export function setMarkerPuffOn(sheet: Sheet, markerId: string, puff: boolean): Sheet {
  requireMarker(sheet.markers, markerId);
  return {
    ...sheet,
    markers: sheet.markers.map((marker) => (marker.id === markerId ? { ...marker, puff } : marker)),
  };
}

export function deleteMarkerOn(sheet: Sheet, markerId: string): Sheet {
  requireMarker(sheet.markers, markerId);
  return { ...sheet, markers: sheet.markers.filter((marker) => marker.id !== markerId) };
}

function selectionOnSheet(selection: PlotSelection, sheetId: string): boolean {
  return selection.kind !== "none" && selection.sheetId === sheetId;
}

export function selectNoteOn(
  sheet: Sheet,
  selection: PlotSelection,
  noteId: string | null,
): { sheet: Sheet; selection: PlotSelection } {
  if (noteId === null) {
    return {
      sheet,
      selection: selectionOnSheet(selection, sheet.id) ? emptySelection() : selection,
    };
  }
  if (!sheet.notes) {
    throw new NotesError("This Page has no Keynotes");
  }
  requireNote(sheet.notes, noteId);
  return { sheet, selection: { kind: "note", sheetId: sheet.id, noteId } };
}

export function selectMarkerOn(
  sheet: Sheet,
  selection: PlotSelection,
  markerId: string | null,
): { sheet: Sheet; selection: PlotSelection } {
  if (markerId === null) {
    return {
      sheet,
      selection: selectionOnSheet(selection, sheet.id) ? emptySelection() : selection,
    };
  }
  requireMarker(sheet.markers, markerId);
  return { sheet, selection: { kind: "marker", sheetId: sheet.id, markerId } };
}

export function pruneSelection(selection: PlotSelection, sheet: Sheet | undefined): PlotSelection {
  if (selection.kind === "none" || !sheet || sheet.id !== selection.sheetId) {
    return selection.kind !== "none" && sheet === undefined ? emptySelection() : selection;
  }
  if (selection.kind === "note") {
    return findNote(sheet.notes, selection.noteId) ? selection : emptySelection();
  }
  if (selection.kind === "marker") {
    return findMarker(sheet.markers, selection.markerId) ? selection : emptySelection();
  }
  const items = selection.items.filter((item) => {
    if (item.kind === "note") {
      return Boolean(findNote(sheet.notes, item.id));
    }
    if (item.kind === "marker") {
      return Boolean(findMarker(sheet.markers, item.id));
    }
    if (item.kind === "shape") {
      return sheet.shapes.some((shape) => shape.id === item.id);
    }
    if (item.kind === "pathway") {
      return (sheet.pathways ?? []).some((pathway) => pathway.id === item.id);
    }
    return true;
  });
  if (items.length === 0) {
    return emptySelection();
  }
  if (items.length === 1 && items[0]?.kind === "note") {
    return { kind: "note", sheetId: sheet.id, noteId: items[0].id };
  }
  if (items.length === 1 && items[0]?.kind === "marker") {
    return { kind: "marker", sheetId: sheet.id, markerId: items[0].id };
  }
  return { kind: "pick", sheetId: sheet.id, items };
}
