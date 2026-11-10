import { PATCHING_HEADERS, patchingLinesOf, type PatchingRowView } from "../document/patching.ts";
import { sortPatchingLines } from "../document/patching-print.ts";
import { isReadOnlyScheduleKind, scheduleRowsOf, scheduleTitle, type OpenScheduleKind, type ScheduleRowView } from "../document/schedule.ts";
import { setScheduleOf, tableRows } from "../document/set-schedules/index.ts";
import { isModelSetKind, tableSpec, tableTextRows } from "../document/tables/index.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import type { SheetTable } from "../document/sheet-table.ts";
import { MIN_SHEET_TABLE_HEIGHT_IN, MIN_SHEET_TABLE_WIDTH_IN } from "../document/sheet-table.ts";
import { PX_PER_IN } from "./camera.ts";
import { paperInchesFromClient } from "./notes.ts";
import { kitHandlesHtml, showKitSize } from "./kit-html.ts";
import { holdFarSide } from "./hold-far-side.ts";
import { DRAG_START_PX, resizeAbout, resizeAnchorFor } from "./handle-kit.ts";
import { cornerOf } from "./handle-drag.ts";
import type { HandleId } from "./handles.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function cellsOf(kind: OpenScheduleKind, document: PlotDocument): { headers: readonly string[]; rows: readonly (readonly string[])[] } {
  if (kind === "patching") {
    // A closet heading is a row of its own, as the set schedules print a group.
    const blank = PATCHING_HEADERS.slice(1).map(() => "");
    return {
      headers: PATCHING_HEADERS,
      rows: sortPatchingLines(patchingLinesOf(document), document).map((line) => (line.kind === "band" ? [line.heading, ...blank] : patchingCells(line.row))),
    };
  }
  if (isReadOnlyScheduleKind(kind)) {
    const [headers = [], ...rows] = isModelSetKind(kind) ? tableRows(setScheduleOf(document, kind)) : tableTextRows(document, kind);
    return { headers, rows };
  }
  const rows = scheduleRowsOf(document, kind);
  return {
    headers: ["Tag", "Type", "Sheet", "Description"],
    rows: rows.map((row) => scheduleCells(row)),
  };
}

function scheduleCells(row: ScheduleRowView): readonly string[] {
  return [row.tag, row.type, row.unplaced ? "Unplaced" : row.sheet, row.description];
}

function patchingCells(row: PatchingRowView): readonly string[] {
  return [
    row.tag,
    row.description,
    row.unplaced ? "Unplaced" : row.location,
    row.switch,
    row.switchPort,
    row.patchPanelPort,
    row.vlan,
    row.ip,
    row.subnetMask,
    row.gateway,
    row.mac,
  ];
}

function titleOf(kind: OpenScheduleKind): string {
  if (isReadOnlyScheduleKind(kind)) return tableSpec(kind).title;
  return kind === "patching" ? "Patching Schedule" : scheduleTitle(kind);
}

export function renderSheetTableHtml(input: {
  document: PlotDocument;
  table: SheetTable;
  pxPerIn: number;
}): string {
  const { headers, rows } = cellsOf(input.table.kind, input.document);
  const head = headers.map((header) => `<th scope="col">${escapeAttr(header)}</th>`).join("");
  const body =
    rows.length === 0
      ? `<tr><td colspan="${headers.length}">No rows yet.</td></tr>`
      : rows
          .map((row) => `<tr>${row.map((cell) => `<td>${escapeAttr(cell)}</td>`).join("")}</tr>`)
          .join("");
  const box = input.table;
  return `
    <div class="sheet-table" data-sheet-table data-sheet-table-move data-kit-box style="left:${box.xIn * input.pxPerIn}px;top:${box.yIn * input.pxPerIn}px;width:${box.widthIn * input.pxPerIn}px;height:${box.heightIn * input.pxPerIn}px">
      <p class="sheet-table-heading">${escapeAttr(titleOf(box.kind))}</p>
      <div class="sheet-table-scroll">
        <table>
          <thead><tr>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
      ${kitHandlesHtml((handle) => `data-sheet-table-handle="${handle}"`, "sheet-table-handle")}
    </div>`;
}

export function bindSheetTable(input: {
  root: ParentNode;
  paper: HTMLElement;
  sheet: Sheet;
  onMove: (xIn: number, yIn: number, size?: { widthIn: number; heightIn: number }) => void;
}): void {
  const frame = input.root.querySelector<HTMLElement>("[data-sheet-table]");
  const table = input.sheet.sheetTable;
  if (!frame || !table) {
    return;
  }
  // A press anywhere on the table moves it, as a Visio shape or the Note: box
  // does (interaction-rules: one click picks, a drag moves); the shared kit's
  // grabbers resize it (handle-kit.ts: draw.io's rule, Shift keeps the shape,
  // Ctrl or Cmd holds the middle). Only the heading moved it before: a strip
  // 4 px tall with the whole Sheet in view (drag audit, 2026-11-09).
  //
  // The same manners as every other drag: nothing happens until the pointer
  // has travelled 4 px, so a click writes nothing; a grabber keeps the offset
  // it was pressed at, so the corner does not jump onto the pointer; Esc puts
  // the table back.
  type Drag = { handle: HandleId | null; grab: { xIn: number; yIn: number }; start: { xIn: number; yIn: number; widthIn: number; heightIn: number }; downX: number; downY: number; moved: boolean };
  let drag: Drag | null = null;
  let live = { xIn: table.xIn, yIn: table.yIn, widthIn: Math.max(table.widthIn, MIN_SHEET_TABLE_WIDTH_IN), heightIn: Math.max(table.heightIn, MIN_SHEET_TABLE_HEIGHT_IN) };
  const show = (): void => {
    frame.style.left = `${live.xIn * PX_PER_IN}px`;
    frame.style.top = `${live.yIn * PX_PER_IN}px`;
    frame.style.width = `${live.widthIn * PX_PER_IN}px`;
    frame.style.height = `${live.heightIn * PX_PER_IN}px`;
  };

  frame.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const handle = (target?.closest<HTMLElement>("[data-sheet-table-handle]")?.dataset.sheetTableHandle ?? null) as HandleId | null;
    if (event.button !== 0 || (!handle && !target?.closest("[data-sheet-table-move]"))) return;
    const origin = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
    const corner = handle ? cornerOf(handle, live) : { xIn: live.xIn, yIn: live.yIn };
    drag = { handle, grab: { xIn: origin.xIn - corner.xIn, yIn: origin.yIn - corner.yIn }, start: { ...live }, downX: event.clientX, downY: event.clientY, moved: false };
    event.stopPropagation();
  });

  frame.addEventListener("pointermove", (event) => {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.downX, event.clientY - drag.downY) < DRAG_START_PX) return;
      drag.moved = true;
      // Captured only now, so a plain click still reaches what it landed on.
      frame.setPointerCapture(event.pointerId);
      window.addEventListener("keydown", onKey, true);
    }
    event.preventDefault();
    const raw = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
    const point = { xIn: raw.xIn - drag.grab.xIn, yIn: raw.yIn - drag.grab.yIn };
    const paper = input.sheet.template.paper;
    if (drag.handle) {
      const anchor = resizeAnchorFor({ handle: drag.handle, box: drag.start, centered: event.ctrlKey || event.metaKey || event.altKey });
      const next = resizeAbout({ handle: drag.handle, box: drag.start, pointer: point, anchor, constrained: event.shiftKey });
      // The far side holds at the least size and at the paper's edge; the box used to slide instead.
      live = holdFarSide(drag.handle, drag.start, next, paper, event.ctrlKey || event.metaKey || event.altKey, { widthIn: MIN_SHEET_TABLE_WIDTH_IN, heightIn: MIN_SHEET_TABLE_HEIGHT_IN });
      showKitSize(frame, live);
    } else {
      live = { ...live, xIn: Math.min(Math.max(point.xIn, 0), paper.widthIn - live.widthIn), yIn: Math.min(Math.max(point.yIn, 0), paper.heightIn - live.heightIn) };
    }
    show();
  });

  const end = (pointerId: number | null): Drag | null => {
    const was = drag;
    drag = null;
    window.removeEventListener("keydown", onKey, true);
    showKitSize(frame, null);
    if (pointerId !== null && frame.hasPointerCapture(pointerId)) frame.releasePointerCapture(pointerId);
    return was;
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !drag) return;
    event.preventDefault();
    event.stopPropagation();
    live = { ...drag.start };
    end(null);
    show();
  };
  const finish = (event: PointerEvent): void => {
    const was = end(event.pointerId);
    if (!was?.moved) return;
    if (event.type === "pointercancel") {
      live = { ...was.start };
      show();
      return;
    }
    input.onMove(live.xIn, live.yIn, was.handle ? { widthIn: live.widthIn, heightIn: live.heightIn } : undefined);
  };
  frame.addEventListener("pointerup", finish);
  frame.addEventListener("pointercancel", finish);
}
