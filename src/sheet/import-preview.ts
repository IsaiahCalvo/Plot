import type { PlotDocument } from "../document/model.ts";
import { skippedColumnsLine, type ImportReport } from "../document/excel-import.ts";
import { withAutoLocations, type AutoRooms } from "../document/auto-location.ts";
import { devicesOnSchedule, SCHEDULE_COLUMNS, scheduleRowsOf, skippedScheduleColumns, type ScheduleExcelRow, type ScheduleKind } from "../document/schedule.ts";

/**
 * Before a Camera or Door Schedule file changes the job, Plot shows what it
 * will change and asks (UI audit KAL-798, C#16). It read the file and applied
 * every row at once; a tag typed new in Excel made a second camera while the
 * old one stayed. Now:
 * - each changed cell is listed, old words then new;
 * - each new tag is listed, and when the file leaves out a tag Plot has, the
 *   row offers "Rename" to that tag. Plot never guesses: Add stays picked until
 *   you choose a rename (the suite rule: an exact name the user confirms);
 * - Apply makes the renames, then the import; Cancel changes nothing.
 * Claude's call, 2026-11-24, after Survey's review-before-apply import.
 */

export type CellChange = { readonly tag: string; readonly header: string; readonly from: string; readonly to: string };
export type NewTag = { readonly tag: string; readonly block: string; readonly gone: readonly { readonly id: string; readonly tag: string }[] };
export type ImportPreview = {
  readonly changes: readonly CellChange[];
  readonly added: readonly NewTag[];
  readonly skipped: number;
  /** The file's columns Plot reads nothing from, such as a "Foreman" a GC added. */
  readonly ignored?: readonly string[];
};

const MAX_CHANGES = 400;

/**
 * What the file would change: `after` is the job with the file applied, worked out and thrown away.
 * Both sides are read with each blank Location showing its room, as the grid and the export show it: a
 * typed "Corridor" that comes back as the room it sits in is no change (tester, PR 880).
 */
export function importPreviewOf(before: PlotDocument, after: PlotDocument, kind: ScheduleKind, rows: readonly ScheduleExcelRow[], report: ImportReport, rooms: AutoRooms = {}): ImportPreview {
  const columns = SCHEDULE_COLUMNS[kind].filter((column) => column.key !== "tag" && column.key !== "cableLength" && column.key !== "pathway");
  const was = new Map(scheduleRowsOf(withAutoLocations(before, rooms), kind).map((row) => [row.deviceId, row]));
  const changes: CellChange[] = [];
  for (const row of scheduleRowsOf(withAutoLocations(after, rooms), kind)) {
    const old = was.get(row.deviceId);
    if (!old) continue;
    for (const column of columns) {
      const from = String((old as Record<string, unknown>)[column.key] ?? "");
      const to = String((row as Record<string, unknown>)[column.key] ?? "");
      if (from !== to && changes.length < MAX_CHANGES) changes.push({ tag: row.tag, header: column.header, from, to });
    }
  }
  const inFile = new Set(rows.map((row) => row.tag.trim().toUpperCase()));
  const gone = devicesOnSchedule(before, kind).filter((device) => !inFile.has(device.name.trim().toUpperCase()));
  const blockName = (id: string): string => before.stencil.blocks.find((block) => block.id === id)?.name ?? "";
  const added = report.added.map((row) => ({
    tag: row.tag,
    block: row.block,
    // The same Block first: a renamed camera is still that camera.
    gone: [...gone]
      .sort((a, b) => Number(blockName(b.blockId) === row.block) - Number(blockName(a.blockId) === row.block))
      .slice(0, 8)
      .map((device) => ({ id: device.id, tag: device.name })),
  }));
  const ignored = skippedScheduleColumns(before, kind, rows);
  return { changes, added, skipped: report.skipped.length, ...(ignored.length ? { ignored } : {}) };
}

export function hasPreviewChanges(preview: ImportPreview): boolean {
  return preview.changes.length > 0 || preview.added.length > 0;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const blank = (value: string): string => (value.trim() ? esc(value) : `<i class="ip-blank">blank</i>`);

export function renderImportPreviewHtml(preview: ImportPreview, source: string): string {
  const changes = preview.changes.length === 0 ? "" : `
    <section class="ir-group">
      <h3>Changes <span class="num">${preview.changes.length}</span></h3>
      <ul class="ir-rows">${preview.changes
        .map((change) => `<li class="ip-change"><b class="num">${esc(change.tag)}</b><span class="ip-field">${esc(change.header)}</span><span class="ip-words">${blank(change.from)} <span class="ip-to" aria-label="to">→</span> ${blank(change.to)}</span></li>`)
        .join("")}</ul>
    </section>`;
  const added = preview.added.length === 0 ? "" : `
    <section class="ir-group">
      <h3>New tags <span class="num">${preview.added.length}</span></h3>
      <p class="ir-note">Plot adds each one as an Unplaced Block. If you renamed a tag in Excel, pick the old tag and Plot renames that Block instead.</p>
      <ul class="ir-rows">${preview.added
        .map((row) => `
        <li class="wr-li wr-pick">
          <b class="num">${esc(row.tag)}</b>
          <span class="ir-why">${esc(row.block)}</span>
          ${row.gone.length === 0 ? "" : `<select class="p-input ir-pick" data-ip-rename="${esc(row.tag)}" aria-label="What ${esc(row.tag)} is">
            <option value="">Add as a new Block</option>
            ${row.gone.map((old) => `<option value="${esc(old.id)}">Rename ${esc(old.tag)} to ${esc(row.tag)}</option>`).join("")}
          </select>`}
        </li>`)
        .join("")}</ul>
    </section>`;
  const held = preview.skipped > 0 ? ` Plot can't read ${preview.skipped} row${preview.skipped === 1 ? "" : "s"}; you see ${preview.skipped === 1 ? "it" : "them"} after you apply.` : "";
  return `
    <div class="dialog-backdrop" data-import-preview>
      <div class="dialog import-review" role="dialog" aria-modal="true" aria-labelledby="import-preview-title">
        <div class="dialog-head">
          <h2 id="import-preview-title">Check the changes from ${esc(source)}</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-ip-cancel aria-label="Cancel">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">Nothing changes until you apply.${held}${preview.ignored?.length ? ` ${esc(skippedColumnsLine(preview.ignored))}` : ""}</p>
        <div class="ir-list">${changes}${added}</div>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-ip-cancel>Cancel</button>
          <button type="button" data-ip-apply>Apply</button>
        </div>
      </div>
    </div>`;
}

let mounted: HTMLElement | null = null;

export function closeImportPreview(): void {
  mounted?.remove();
  mounted = null;
}

export function importPreviewOpen(): boolean {
  return mounted !== null && mounted.isConnected;
}

/** The renames picked: old Device id to its new tag. Two new tags can't take one old tag. */
export type Renames = readonly { readonly deviceId: string; readonly tag: string }[];

export function openImportPreview(input: { preview: ImportPreview; source: string; onApply: (renames: Renames) => void }): void {
  closeImportPreview();
  const host = document.createElement("div");
  host.innerHTML = renderImportPreviewHtml(input.preview, input.source);
  const root = host.firstElementChild as HTMLElement;
  document.body.append(root);
  mounted = root;
  const selects = [...root.querySelectorAll<HTMLSelectElement>("[data-ip-rename]")];
  // One old tag goes to one new tag: once picked, the other rows can't pick it.
  const lockTaken = (): void => {
    const taken = new Set(selects.map((select) => select.value).filter(Boolean));
    for (const select of selects) {
      for (const option of select.options) option.disabled = option.value !== "" && option.value !== select.value && taken.has(option.value);
    }
  };
  root.addEventListener("change", lockTaken);
  root.querySelector("[data-ip-apply]")?.addEventListener("click", () => {
    const renames = selects.filter((select) => select.value).map((select) => ({ deviceId: select.value, tag: select.dataset.ipRename ?? "" }));
    closeImportPreview();
    input.onApply(renames);
  });
  root.querySelectorAll("[data-ip-cancel]").forEach((button) => button.addEventListener("click", closeImportPreview));
  root.addEventListener("click", (event) => {
    if (event.target === root) closeImportPreview();
  });
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeImportPreview();
    }
  });
  (selects[0] ?? root.querySelector<HTMLElement>("[data-ip-apply]"))?.focus();
}
