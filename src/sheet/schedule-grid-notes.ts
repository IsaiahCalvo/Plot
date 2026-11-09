/**
 * Excel's Notes in the schedule grid (cell-notes.ts holds them in the job).
 * Microsoft, "Insert comments and notes in Excel": a red indicator in the
 * cell's top right corner; the note shows while the pointer rests on the
 * cell; Shift+F2 (or right-click New Note / Edit Note) opens it to type in;
 * clicking away keeps what was typed; Delete Note takes it off.
 */

/** The cell's note key: the row's key and the column's key, joined. */
export const noteCellKey = (row: string, col: string): string => `${row}\u0000${col}`;

/** Marks the cells that carry a note, and only those. */
export function paintNotes(body: HTMLElement, notes: ReadonlyMap<string, string> | undefined, rowIds: readonly string[], colKeys: readonly string[]): void {
  body.querySelectorAll("td.has-note").forEach((cell) => cell.classList.remove("has-note"));
  if (!notes || notes.size === 0) return;
  const rows = [...body.children] as HTMLElement[];
  rows.forEach((row, y) => {
    const id = rowIds[y];
    if (id === undefined) return;
    colKeys.forEach((col, x) => {
      if (notes.has(noteCellKey(id, col))) row.querySelector(`td[data-x="${x}"]`)?.classList.add("has-note");
    });
  });
}

let shown: { box: HTMLDivElement; cell: Element } | null = null;
let editing: HTMLDivElement | null = null;

/** Beside the cell, to its right, as Excel draws a note; to its left when the window ends first. */
function place(box: HTMLElement, cell: Element): void {
  const r = cell.getBoundingClientRect();
  const w = box.offsetWidth || 220;
  const left = r.right + 8 + w > window.innerWidth ? Math.max(8, r.left - 8 - w) : r.right + 8;
  box.style.left = `${Math.round(left)}px`;
  box.style.top = `${Math.round(Math.max(8, Math.min(r.top, window.innerHeight - (box.offsetHeight || 60) - 8)))}px`;
}

export function hideNote(): void {
  shown?.box.remove();
  shown = null;
}

/** The note while the pointer rests on its cell. */
export function showNote(cell: Element, text: string): void {
  if (editing) return;
  if (shown?.cell === cell) return;
  hideNote();
  const box = window.document.createElement("div");
  box.className = "sc-note";
  box.dataset.gridNoteTip = "";
  box.setAttribute("role", "tooltip");
  box.textContent = text;
  window.document.body.append(box);
  place(box, cell);
  shown = { box, cell };
}

export function noteEditorOpen(): boolean {
  return editing !== null;
}

/**
 * The note open to type in. Clicking away or Escape keeps the words, as
 * Excel's note box does; a note left blank is taken off.
 */
export function openNoteEditor(cell: Element, text: string, onDone: (text: string | null) => void): void {
  hideNote();
  editing?.remove();
  const box = window.document.createElement("div");
  box.className = "sc-note is-editing";
  box.dataset.gridNote = "";
  const area = window.document.createElement("textarea");
  area.className = "sc-note-text";
  area.dataset.kind = "text";
  area.value = text;
  area.rows = 4;
  area.setAttribute("aria-label", "Note");
  box.append(area);
  window.document.body.append(box);
  place(box, cell);
  editing = box;
  let done = false;
  const finish = (save: boolean): void => {
    if (done) return;
    done = true;
    window.document.removeEventListener("pointerdown", away, true);
    box.remove();
    if (editing === box) editing = null;
    onDone(save ? area.value : null);
  };
  const away = (event: PointerEvent): void => {
    if (event.target instanceof Node && box.contains(event.target)) return;
    finish(true);
  };
  window.document.addEventListener("pointerdown", away, true);
  area.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      finish(true);
    }
  });
  area.focus();
  area.setSelectionRange(area.value.length, area.value.length);
}
