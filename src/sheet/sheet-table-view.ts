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
    <div class="sheet-table" data-sheet-table style="left:${box.xIn * input.pxPerIn}px;top:${box.yIn * input.pxPerIn}px;width:${box.widthIn * input.pxPerIn}px;height:${box.heightIn * input.pxPerIn}px">
      <p class="sheet-table-heading" data-sheet-table-move>${escapeAttr(titleOf(box.kind))}</p>
      <div class="sheet-table-scroll">
        <table>
          <thead><tr>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    </div>`;
}

export function bindSheetTable(input: {
  root: ParentNode;
  paper: HTMLElement;
  sheet: Sheet;
  onMove: (xIn: number, yIn: number) => void;
}): void {
  const frame = input.root.querySelector<HTMLElement>("[data-sheet-table]");
  const table = input.sheet.sheetTable;
  if (!frame || !table) {
    return;
  }
  let moving = false;
  let grabX = 0;
  let grabY = 0;
  let xIn = table.xIn;
  let yIn = table.yIn;

  frame.querySelector("[data-sheet-table-move]")?.addEventListener("pointerdown", (event) => {
    if (!(event instanceof PointerEvent) || event.button !== 0) {
      return;
    }
    const origin = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
    moving = true;
    grabX = origin.xIn - xIn;
    grabY = origin.yIn - yIn;
    frame.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  });

  frame.addEventListener("pointermove", (event) => {
    if (!moving) {
      return;
    }
    const point = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
    const paper = input.sheet.template.paper;
    const widthIn = Math.max(table.widthIn, MIN_SHEET_TABLE_WIDTH_IN);
    const heightIn = Math.max(table.heightIn, MIN_SHEET_TABLE_HEIGHT_IN);
    xIn = Math.min(Math.max(point.xIn - grabX, 0), paper.widthIn - widthIn);
    yIn = Math.min(Math.max(point.yIn - grabY, 0), paper.heightIn - heightIn);
    frame.style.left = `${xIn * PX_PER_IN}px`;
    frame.style.top = `${yIn * PX_PER_IN}px`;
  });

  const finish = (event: PointerEvent): void => {
    if (!moving) {
      return;
    }
    moving = false;
    if (frame.hasPointerCapture(event.pointerId)) {
      frame.releasePointerCapture(event.pointerId);
    }
    input.onMove(xIn, yIn);
  };
  frame.addEventListener("pointerup", finish);
  frame.addEventListener("pointercancel", finish);
}
