import { isReadOnlyTab } from "../shell/read-only.ts";
import { notesContentHeightIn } from "../document/notes-layout.ts";
import { clampNotesBox, snapNotesMove, snapNotesResize, type Guide } from "../document/notes-snap.ts";
import type { Sheet } from "../document/sheet.ts";
import { frameSnapAt, type PaperRect } from "../document/viewports.ts";
import { showGuides } from "./enlarged-plan-bind.ts";
import { kitHandlesHtml, showKitSize } from "./kit-html.ts";
import { resizeAbout, resizeAnchorFor } from "./handle-kit.ts";
import { CORNER_IDS, EDGE_IDS, type HandleId } from "./handles.ts";
import { PX_PER_IN } from "./camera.ts";
import { paperInchesFromClient, paperPxPerIn } from "./notes.ts";
import { cornerOf } from "./handle-drag.ts";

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


/** The eight handles, placed in percent of the box so they ride its size; handles.css draws and shows them when picked. */
export function notesHandlesHtml(): string {
  return kitHandlesHtml((id) => `data-notes-handle="${id}"`, "notes-handle", NOTES_HANDLE_IDS);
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
    if (event.button !== 0 || input.locked || !target || isReadOnlyTab()) return;
    const field = target.closest("textarea, input");
    // Typing in a note: the press places the caret or selects words, as in any text box.
    if (field && field === document.activeElement) return;
    const handle = target.closest<HTMLElement>("[data-notes-handle]")?.dataset.notesHandle as HandleId | undefined;
    const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
    drag = {
      kind: handle ? "resize" : "move",
      handle: handle ?? "br",
      start: { ...live },
      // A move holds the press's spot on the box; a resize holds how far the press landed from the grabber's own point, so the corner does not jump onto the pointer.
      grab: handle ? { xIn: at.xIn - cornerOf(handle, live).xIn, yIn: at.yIn - cornerOf(handle, live).yIn } : { xIn: at.xIn - live.xIn, yIn: at.yIn - live.yIn },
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
    if (!drag.moved) window.addEventListener("keydown", onKey, true);
    drag.moved = true;
    frame.classList.add(drag.kind === "move" ? "is-moving" : "is-resizing");
    const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
    // 6 screen px of reach and a grid that gets finer zoomed in (viewports.ts frameSnapAt).
    const snap = frameSnapAt(paperPxPerIn(paper, sheet));
    if (drag.kind === "move") {
      const raw = { ...drag.start, xIn: at.xIn - drag.grab.xIn, yIn: at.yIn - drag.grab.yIn };
      const next = event.altKey ? { box: clampNotesBox(sheet, raw), guides: [] } : snapNotesMove(sheet, raw, snap);
      place(next.box, next.guides);
      input.onMove(live.xIn, live.yIn);
      return;
    }
    // draw.io's rule: Shift keeps the proportions, Ctrl or Cmd holds the center still. Alt does too,
    // as in Survey and on every other box here (a placed schedule, a View, a Shape).
    const centered = event.ctrlKey || event.metaKey || event.altKey;
    const anchor = resizeAnchorFor({ handle: drag.handle, box: drag.start, centered });
    const pointer = { xIn: at.xIn - drag.grab.xIn, yIn: at.yIn - drag.grab.yIn };
    const raw = resizeAbout({ handle: drag.handle, box: drag.start, pointer, anchor, constrained: event.shiftKey });
    // Snapping one edge would pull a centered or proportional resize out of true.
    const free = event.altKey || centered || event.shiftKey;
    const next = free ? { box: clampNotesBox(sheet, raw), guides: [] } : snapNotesResize(sheet, raw, drag.handle, snap);
    place(next.box, next.guides);
    showKitSize(frame, { widthIn: live.widthIn, heightIn: frame.offsetHeight / PX_PER_IN });
    input.onResize(live);
  });

  // Esc puts the box back where the drag found it, as it does for every other drag.
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !drag?.moved) return;
    event.preventDefault();
    event.stopPropagation();
    const was = drag;
    drag = null;
    window.removeEventListener("keydown", onKey, true);
    frame.classList.remove("is-moving", "is-resizing");
    showKitSize(frame, null);
    place(was.start, []);
    if (was.kind === "move") input.onMove(live.xIn, live.yIn);
    else input.onResize(live);
  };

  const finish = (event: PointerEvent): void => {
    const was = drag;
    drag = null;
    window.removeEventListener("keydown", onKey, true);
    if (frame.hasPointerCapture(event.pointerId)) frame.releasePointerCapture(event.pointerId);
    if (!was) return;
    frame.classList.remove("is-moving", "is-resizing");
    showKitSize(frame, null);
    showGuides(paper, []);
    if (!was.moved && was.field && event.type === "pointerup") focusAt(was.field, was.at.x, was.at.y);
  };
  frame.addEventListener("pointerup", finish);
  frame.addEventListener("pointercancel", finish);
}
