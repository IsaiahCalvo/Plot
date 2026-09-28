import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { patchingRowsOf } from "../document/patching.ts";
import { devicesOnSchedule } from "../document/schedule.ts";
import { icon } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * What the frame's own panes hold: Sheets, Schedules and Notes. These were the
 * right rail's tabs in version 2. Rows are Rayon's canvas rows: 28 tall,
 * radius 7, the current one on `#f5f5f5` at weight 500.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function sheetsPaneHtml(document: PlotDocument, sheet: Sheet | null, busy: boolean): string {
  const sections = document.sections.filter((section) => section.sheets.length > 0 || section.title.length > 0);
  const firstTitled = document.sections.find((section) => section.letter === "B" && section.title.length > 0)
    ?? document.sections.find((section) => section.title.length > 0);
  const add = firstTitled
    ? `<button type="button" class="icon-btn" data-add-sheet="${escapeAttr(firstTitled.letter)}" ${busy ? "disabled" : ""} ${tipAttrs(`Add a Sheet to Section ${firstTitled.letter}`)}>${icon("plus")}</button>`
    : "";
  const body = sections
    .map((section) => {
      const rows = section.sheets
        .map((item) => {
          const title = item.titleBlock.drawingTitle || item.name;
          return `<button type="button" class="pane-row" data-open-sheet="${escapeAttr(item.id)}" aria-current="${item.id === sheet?.id}"><span class="pane-row-name num">${escapeAttr(item.id)}</span><span class="pane-row-kind">${escapeAttr(title)}</span></button>`;
        })
        .join("");
      const label = section.title ? `${section.letter} · ${section.title}` : `Section ${section.letter}`;
      const addHere = section.title
        ? `<button type="button" class="icon-btn is-small" data-add-sheet="${escapeAttr(section.letter)}" ${busy ? "disabled" : ""} ${tipAttrs(`Add a Sheet to Section ${section.letter}`)}>${icon("plus", 14)}</button>`
        : "";
      return `<div class="pane-group"><div class="pane-group-head"><span>${escapeAttr(label)}</span>${addHere}</div>${rows || `<p class="empty-line">No Sheets in this Section.</p>`}</div>`;
    })
    .join("");
  const current = sheet
    ? `<div class="pane-group pane-sheet">
        <div class="pane-group-head"><span>Sheet ${escapeAttr(sheet.id)}</span></div>
        <button type="button" class="pane-row" data-forward="[data-duplicate-sheet]">${icon("copy")}<span class="pane-row-name">Duplicate…</span></button>
        <label class="prop-row"><span class="prop-label">Floor</span><input class="prop-input num" data-building-floor type="number" min="1" step="1" inputmode="numeric" value="${sheet.buildingFloor}" /></label>
      </div>`
    : "";
  return `
    <div class="panel-head"><h2>Sheets</h2><span class="grow"></span>${add}</div>
    <div class="pane-body">${body || `<p class="empty-line">This Project has no Sheets yet.</p>`}${current}</div>`;
}

export function schedulesPaneHtml(document: PlotDocument): string {
  const rows: readonly { kind: string; label: string; count: number }[] = [
    { kind: "camera", label: "Camera Schedule", count: devicesOnSchedule(document, "camera").length },
    { kind: "door", label: "Door Schedule", count: devicesOnSchedule(document, "door").length },
    { kind: "patching", label: "Patching Schedule", count: patchingRowsOf(document).length },
  ];
  const open = document.scheduleView;
  return rows
    .map(
      (row) => `
        <button type="button" class="pane-row schedule-row" data-open-schedule="${row.kind}" aria-current="${open === row.kind}">
          ${icon("table")}<span class="pane-row-name">${escapeAttr(row.label)}</span><span class="pane-row-kind num">${row.count}</span>
        </button>`,
    )
    .join("");
}

export function notesPaneHtml(sheet: Sheet, pendingMarkerNoteId: string | null, pendingPuff: boolean): string {
  const frame = sheet.notes;
  if (!frame) {
    return `
      <p class="empty-line">This Sheet has no Notes frame yet.</p>
      <div class="pane-actions"><button type="button" class="btn-secondary" data-forward="[data-add-notes]">${icon("notes")}Place Notes frame</button></div>`;
  }
  const rows = frame.notes
    .map((note) => {
      const markers = sheet.markers.filter((marker) => marker.noteId === note.id).length;
      return `
        <div class="pane-row note-row" data-note-row="${escapeAttr(note.id)}">
          <span class="note-num num">${note.number}</span>
          <span class="pane-row-name note-text">${escapeAttr(note.text || "Empty note")}</span>
          <span class="pane-row-kind note-markers num" ${tipAttrs(`${markers} marker${markers === 1 ? "" : "s"} on the plan`)}>${markers}</span>
        </div>`;
    })
    .join("");
  const options = frame.notes
    .map((note) => `<option value="${escapeAttr(note.id)}">${note.number} · ${escapeAttr(note.text.slice(0, 40))}</option>`)
    .join("");
  const retarget = sheet.markers.length > 0 && options
    ? `<label class="prop-row"><span class="prop-label">Marker</span><select class="prop-input" data-retarget-marker>${options}</select></label>`
    : "";
  return `
    <div class="note-list">${rows || `<p class="empty-line">No notes yet.</p>`}</div>
    <div class="pane-actions">
      <button type="button" class="btn-secondary" data-add-note-item>${icon("plus", 14)}Add note</button>
      <button type="button" class="btn-secondary ${pendingMarkerNoteId ? "is-on" : ""}" data-forward="[data-place-marker]">${icon("marker")}${pendingMarkerNoteId ? "Click the Viewport" : "Place marker"}</button>
      <label class="check-row"><input type="checkbox" data-pending-puff ${pendingPuff ? "checked" : ""} />Puff</label>
    </div>
    ${retarget}`;
}
