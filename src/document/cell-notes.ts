/**
 * Excel's Notes on schedule cells: a few words pinned to one cell for whoever
 * edits the schedule next ("verify mount height with the PM"). Sources:
 * Microsoft, "Insert comments and notes in Excel": Shift+F2 adds or edits the
 * cell's note; a red indicator marks the cell's corner and the note shows
 * while the pointer rests on it; right-click New Note, Edit Note, Delete Note.
 * Notes do not print unless asked (Page Setup, Comments: None is Excel's
 * default), so Plot keeps them off paper and out of Excel export.
 * A note is kept by the row's key (a Device's id, a custom table's row) and
 * the column's key, so a sort or a filter never moves it to another cell.
 */

export type CellNote = { readonly kind: string; readonly row: string; readonly col: string; readonly text: string };

export type CellNoteAction = { readonly type: "setCellNote"; readonly kind: string; readonly row: string; readonly col: string; readonly text: string };

export function isCellNoteAction(action: { readonly type: string }): action is CellNoteAction {
  return action.type === "setCellNote";
}

const same = (note: CellNote, kind: string, row: string, col: string): boolean => note.kind === kind && note.row === row && note.col === col;

/** The note on one cell, or "". */
export function noteAt(notes: readonly CellNote[] | undefined, kind: string, row: string, col: string): string {
  return notes?.find((note) => same(note, kind, row, col))?.text ?? "";
}

/** A blank text deletes the note; the same text changes nothing (the same list back). */
export function applyCellNoteAction(notes: readonly CellNote[], action: CellNoteAction): readonly CellNote[] {
  const text = action.text.replace(/\r\n?/g, "\n").trim();
  const at = notes.findIndex((note) => same(note, action.kind, action.row, action.col));
  if (at < 0 && !text) return notes;
  if (at >= 0 && notes[at]!.text === text) return notes;
  if (!text) return notes.filter((_, index) => index !== at);
  const next = { kind: action.kind, row: action.row, col: action.col, text };
  return at < 0 ? [...notes, next] : notes.map((note, index) => (index === at ? next : note));
}

/**
 * A custom table's rows are keyed by place ("#r3"), so taking rows out or
 * putting rows in moves the notes below with their rows, as Excel's do;
 * a note on a row taken out goes with it.
 */
export function shiftCustomNotes(notes: readonly CellNote[], kind: string, change: { readonly deleteRows?: readonly number[]; readonly insertRows?: { readonly at: number; readonly count: number } }): readonly CellNote[] {
  const gone = new Set(change.deleteRows ?? []);
  const insert = change.insertRows && change.insertRows.count > 0 ? change.insertRows : null;
  if (gone.size === 0 && !insert) return notes;
  let moved = false;
  const out: CellNote[] = [];
  for (const note of notes) {
    const match = note.kind === kind ? /^#r(\d+)$/.exec(note.row) : null;
    if (!match) {
      out.push(note);
      continue;
    }
    let index = Number(match[1]);
    if (gone.has(index)) {
      moved = true;
      continue;
    }
    index -= [...gone].filter((row) => row < index).length;
    if (insert && index >= insert.at) index += insert.count;
    const row = `#r${index}`;
    if (row !== note.row) moved = true;
    out.push(row === note.row ? note : { ...note, row });
  }
  return moved ? out : notes;
}

export function parseCellNotes(raw: unknown): readonly CellNote[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = raw.flatMap((item): CellNote[] => {
    if (!item || typeof item !== "object") return [];
    const { kind, row, col, text } = item as Record<string, unknown>;
    return typeof kind === "string" && typeof row === "string" && typeof col === "string" && typeof text === "string" && text.trim() ? [{ kind, row, col, text }] : [];
  });
  return out.length > 0 ? out : undefined;
}
