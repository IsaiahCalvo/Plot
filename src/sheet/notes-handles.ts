import { notesContentHeightIn } from "../document/notes-layout.ts";
import { clampNotesBox, snapNotesMove, snapNotesResize, type Guide } from "../document/notes-snap.ts";
import type { Sheet } from "../document/sheet.ts";
import type { PaperRect } from "../document/viewports.ts";
import { showGuides } from "./enlarged-plan-bind.ts";
import { cornerOf, cursorForHandle } from "./handle-drag.ts";
import { KIT, resizeAbout, resizeAnchorFor } from "./handle-kit.ts";
import { CORNER_IDS, EDGE_IDS, type HandleId } from "./handles.ts";
import { PX_PER_IN } from "./camera.ts";
import { paperInchesFromClient } from "./notes.ts";

/**
 * The Note: box's move and resize, in one place, on Plot's shared handle kit
 * (handle-kit.ts: Survey's look and draw.io's resize rule; viewports.ts
 * snapping). Picked, it shows Survey's eight grabbers: round corners and a
 * pill on each edge middle. A press anywhere else on the box drags it; a click
 * on a note's words (no drag) types in it. Alt drags without snapping, Shift
 * keeps the proportions, and Ctrl or Cmd resizes from the center. The box
 * never turns, so it has no rotate handle and no pin.
 */

export const NOTES_HANDLE_IDS: readonly HandleId[] = [...CORNER_IDS, ...EDGE_IDS];

const UNIT = { xIn: 0, yIn: 0, widthIn: 100, heightIn: 100 };

/** The eight handles, placed in percent of the box so they ride its size; handles.css draws and shows them when picked. */
export function notesHandlesHtml(): string {
  return NOTES_HANDLE_IDS.map((id) => {
    const at = cornerOf(id, UNIT);
    const edge = (EDGE_IDS as readonly string[]).includes(id);
    const across = id === "mt" || id === "mb";
    const w = edge ? (across ? KIT.pillLong : KIT.pillShort) : KIT.cornerR * 2;
    const h = edge ? (across ? KIT.pillShort : KIT.pillLong) : KIT.cornerR * 2;
    const look = edge ? "kit-html-pill" : "kit-html-dot";
    return `<span class="notes-handle kit-html ${look}" data-notes-handle="${id}" style="left:${at.xIn}%;top:${at.yIn}%;cursor:${cursorForHandle(id)};--hw:${w};--hh:${h}" aria-hidden="true"></span>`;
  }).join("");
}

const SLOP_PX = 4;

type Drag = { kind: "move" | "resize"; handle: HandleId; start: PaperRect; grab: { xIn: number; yIn: number }; downX: number; downY: number; moved: boolean; field: HTMLElement | null; at: { x: number; y: number } };

function isField(node: Element | null): node is HTMLInputElement | HTMLTextAreaElement {
  return node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement;
}

/** Put the caret where he clicked in a note, as a plain click in a text box does. */
function focusAt(field: HTMLElement, x: number, y: number): void {
  field.focus({ preventScroll: true });
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
  const spot = doc.caretPositionFromPoint?.(x, y);
  if (isField(field) && spot && spot.offsetNode === field) field.setSelectionRange(spot.offset, spot.offset);
}

export function bindNotesDrag(input: {
  frame: HTMLElement;
  paper: HTMLElement;
  sheet: Sheet;
  locked?: boolean;
  onMove: (xIn: number, yIn: number) => void;
  onResize: (box: PaperRect) => void;
}): void {
  const { frame, paper, sheet } = input;
  const notes = sheet.notes;
  if (!notes) return;
  let live: PaperRect = { xIn: notes.xIn, yIn: notes.yIn, widthIn: notes.widthIn, heightIn: notes.heightIn };
  let drag: Drag | null = null;

  const place = (box: PaperRect, guides: readonly Guide[]): void => {
    live = box;
    // The words rewrap at the new width now; the box is never shorter than they are.
    const shown = Math.max(box.heightIn, notesContentHeightIn({ widthIn: box.widthIn, notes: notes.notes }));
    frame.style.left = `${box.xIn * PX_PER_IN}px`;
    frame.style.top = `${box.yIn * PX_PER_IN}px`;
    frame.style.width = `${box.widthIn * PX_PER_IN}px`;
    frame.style.height = `${shown * PX_PER_IN}px`;
    showGuides(paper, guides);
  };

  frame.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (event.button !== 0 || input.locked || !target) return;
    const field = target.closest("textarea, input");
    // Typing in a note: the press places the caret or selects words, as in any text box.
    if (field && field === document.activeElement) return;
    const handle = target.closest<HTMLElement>("[data-notes-handle]")?.dataset.notesHandle as HandleId | undefined;
    const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
    drag = {
      kind: handle ? "resize" : "move",
      handle: handle ?? "br",
      start: { ...live },
      grab: { xIn: at.xIn - live.xIn, yIn: at.yIn - live.yIn },
      downX: event.clientX,
      downY: event.clientY,
      moved: false,
      field: field instanceof HTMLElement ? field : null,
      at: { x: event.clientX, y: event.clientY },
    };
    frame.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });

  frame.addEventListener("pointermove", (event) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.downX, event.clientY - drag.downY) < SLOP_PX) return;
    drag.moved = true;
    frame.classList.add(drag.kind === "move" ? "is-moving" : "is-resizing");
    const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
    if (drag.kind === "move") {
      const raw = { ...drag.start, xIn: at.xIn - drag.grab.xIn, yIn: at.yIn - drag.grab.yIn };
      const next = event.altKey ? { box: clampNotesBox(sheet, raw), guides: [] } : snapNotesMove(sheet, raw);
      place(next.box, next.guides);
      input.onMove(live.xIn, live.yIn);
      return;
    }
    // draw.io's rule: Shift keeps the proportions, Ctrl or Cmd holds the center still.
    const centered = event.ctrlKey || event.metaKey;
    const anchor = resizeAnchorFor({ handle: drag.handle, box: drag.start, toPin: centered });
    const raw = resizeAbout({ handle: drag.handle, box: drag.start, pointer: at, anchor, constrained: event.shiftKey });
    // Snapping one edge would pull a centered or proportional resize out of true.
    const free = event.altKey || centered || event.shiftKey;
    const next = free ? { box: clampNotesBox(sheet, raw), guides: [] } : snapNotesResize(sheet, raw, drag.handle);
    place(next.box, next.guides);
    input.onResize(live);
  });

  const finish = (event: PointerEvent): void => {
    const was = drag;
    drag = null;
    if (!was) return;
    if (frame.hasPointerCapture(event.pointerId)) frame.releasePointerCapture(event.pointerId);
    frame.classList.remove("is-moving", "is-resizing");
    showGuides(paper, []);
    if (!was.moved && was.field && event.type === "pointerup") focusAt(was.field, was.at.x, was.at.y);
  };
  frame.addEventListener("pointerup", finish);
  frame.addEventListener("pointercancel", finish);
}
