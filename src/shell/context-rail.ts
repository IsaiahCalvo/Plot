import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { renderLayersPanelHtml } from "../sheet/layers-panel.ts";
import { patchingRowsOf } from "../document/patching.ts";
import { devicesOnSchedule } from "../document/schedule.ts";
import { chromeState, type RailTab } from "./chrome-state.ts";
import { deskFocus, MODE_WORD } from "./contracts.ts";
import { icon, type IconName } from "./icons.ts";
import { renderSelectionSectionHtml } from "./selection-panel.ts";

/**
 * §2.5 — the 288px right rail. Selection on top, always, not a tab; then Layers,
 * Notes and Schedules as three tabs with exactly one open.
 *
 * Collapsed it is a 44px strip of four glyphs, and clicking one expands the rail
 * and opens that section.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const TABS: readonly { name: RailTab; label: string; glyph: IconName }[] = [
  { name: "layers", label: "Layers", glyph: "layers" },
  { name: "notes", label: "Notes", glyph: "notes" },
  { name: "schedules", label: "Schedules", glyph: "table" },
];

function notesTab(sheet: Sheet, pendingMarkerNoteId: string | null, pendingPuff: boolean): string {
  const frame = sheet.notes;
  const frameLine = frame
    ? `<p class="rail-note">The Notes frame is on this Sheet. Drag its heading to move it.</p>`
    : `<p class="rail-note">This Sheet has no Notes frame yet.<button type="button" class="btn-text" data-forward="[data-add-notes]">${icon("notes")}Place frame</button></p>`;
  const rows = (frame?.notes ?? [])
    .map((note) => {
      const markers = sheet.markers.filter((marker) => marker.noteId === note.id).length;
      return `
        <div class="note-row" data-note-row="${escapeAttr(note.id)}">
          <span class="note-num num">${note.number}</span>
          <span class="note-text">${escapeAttr(note.text || "Empty note")}</span>
          <span class="note-markers">${markers} marker${markers === 1 ? "" : "s"}</span>
        </div>`;
    })
    .join("");
  const marker = sheet.markers.length > 0;
  const options = (frame?.notes ?? [])
    .map((note) => `<option value="${escapeAttr(note.id)}">${note.number} · ${escapeAttr(note.text.slice(0, 40))}</option>`)
    .join("");
  return `
    ${frameLine}
    <div class="note-list">${rows || `<p class="empty-line">No notes yet.</p>`}</div>
    ${
      frame
        ? `<div class="rail-actions">
            <button type="button" class="btn-text" data-add-note-item>${icon("plus", 14)}Add note</button>
            <button type="button" class="btn-text ${pendingMarkerNoteId ? "is-on" : ""}" data-forward="[data-place-marker]">${icon("marker")}${pendingMarkerNoteId ? "Click the Viewport" : "Place marker"}</button>
            <label class="rail-check"><input type="checkbox" data-pending-puff ${pendingPuff ? "checked" : ""} />Puff</label>
            ${marker && options ? `<label class="f wide"><span class="f-label">Retarget this Marker</span><select data-retarget-marker>${options}</select></label>` : ""}
          </div>`
        : ""
    }`;
}

function schedulesTab(document: PlotDocument): string {
  const cameras = devicesOnSchedule(document, "camera").length;
  const doors = devicesOnSchedule(document, "door").length;
  const rows: readonly { kind: string; label: string; count: number }[] = [
    { kind: "camera", label: "Camera Schedule", count: cameras },
    { kind: "door", label: "Door Schedule", count: doors },
    { kind: "patching", label: "Patching Schedule", count: patchingRowsOf(document).length },
  ];
  return `
    <div class="schedule-rows">
      ${rows
        .map(
          (row) => `
        <button type="button" class="schedule-row" data-open-schedule="${row.kind}" title="Opens the ${escapeAttr(row.label)} in a dock under the Sheet">
          ${icon("table")}<span>${escapeAttr(row.label)}</span><span class="num">${row.count} row${row.count === 1 ? "" : "s"}</span>
        </button>`,
        )
        .join("")}
    </div>
    <p class="rail-note">One row is one Device. Excel cannot place or move a Device on the plan.</p>`;
}

export type RailInput = {
  document: PlotDocument;
  sheet: Sheet | null | undefined;
  tool: string;
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
};

/** Selection, then the three tabs. The phone's Layers drawer shows the same thing. */
export function renderRailSectionsHtml(input: RailInput): string {
  const open = chromeState().railTab;
  const sheet = input.sheet ?? null;
  const tabs = TABS.map(
    (tab) =>
      `<button type="button" role="tab" data-rail-tab="${tab.name}" aria-selected="${open === tab.name}">${tab.label}</button>`,
  ).join("");
  const noSheet = `<p class="empty-line">Open a Sheet to see what is on it.</p>`;
  /**
   * All three panes are in the DOM and two are hidden. Every control in them is
   * bound once, at paint, by whoever owns it, so switching tabs is a class
   * change here rather than a re-render that would drop those listeners.
   */
  const panes: readonly { name: RailTab; html: string }[] = [
    { name: "layers", html: sheet ? renderLayersPanelHtml({ document: input.document, sheet }) : noSheet },
    {
      name: "notes",
      html: sheet ? notesTab(sheet, input.pendingMarkerNoteId, input.pendingMarkerPuff) : noSheet,
    },
    { name: "schedules", html: schedulesTab(input.document) },
  ];
  const body = panes
    .map((pane) => `<div class="rail-pane" data-rail-pane="${pane.name}" ${pane.name === open ? "" : "hidden"}>${pane.html}</div>`)
    .join("");
  return `
    ${renderSelectionSectionHtml({ document: input.document, sheet, tool: input.tool })}
    <div class="rail-tabs" role="tablist" aria-label="Rail sections">${tabs}</div>
    <div class="rail-scroll" data-rail-body>${body}</div>`;
}

export function renderContextRailHtml(input: RailInput): string {
  const open = chromeState().railTab;
  const mode = MODE_WORD[deskFocus.get()];
  const strip = TABS.map(
    (tab) =>
      `<button type="button" class="tool" data-rail-strip="${tab.name}" aria-pressed="${open === tab.name}" aria-label="${tab.label}" title="${tab.label}">${icon(tab.glyph)}</button>`,
  ).join("");
  return `
    <aside class="rail rail-right" aria-label="${escapeAttr(mode)} properties">
      <div class="rail-head">
        <h2 data-rail-mode>${escapeAttr(mode)}</h2>
        <button type="button" class="rail-collapse" data-toggle-rail="right" title="Collapse this rail — F8" aria-label="Collapse this rail">${icon("chevs", 14)}</button>
      </div>
      <div class="rail-strip">
        <button type="button" class="tool" data-toggle-rail="right" aria-label="Expand this rail" title="Expand this rail — F8">${icon("select")}</button>
        ${strip}
      </div>
      ${renderRailSectionsHtml(input)}
    </aside>`;
}
