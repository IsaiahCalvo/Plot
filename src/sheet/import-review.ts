import type { OpenScheduleKind, PlotDocument } from "../document/model.ts";
import { importSummary, type ImportReport } from "../document/excel-import.ts";
import { isIpBlock } from "../document/device.ts";
import { scheduleCategoryId } from "../document/schedule.ts";

/**
 * The review step after an Excel import (workflow audit 4, Survey's rules).
 * The import has already applied every row it could; this lists what it
 * added as Unplaced and the rows it held back, each with the reason, and lets
 * him pick a Block for a new tag Plot could not read. It mounts on the body,
 * outside Plot's repaint, so a save or a toast does not close it.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

/** The Blocks a new row on this Schedule can become. */
export function reviewBlockOptions(document: PlotDocument, kind: OpenScheduleKind): { id: string; name: string }[] {
  if (kind !== "patching" && kind !== "camera" && kind !== "door") return [];
  const blocks = kind === "patching"
    ? document.stencil.blocks.filter((block) => isIpBlock(document.stencil, block))
    : document.stencil.blocks.filter((block) => block.categoryId === scheduleCategoryId(kind));
  return blocks.map((block) => ({ id: block.id, name: block.name }));
}

export function renderImportReviewHtml(input: {
  report: ImportReport;
  options: readonly { id: string; name: string }[];
  source: string;
}): string {
  const { report } = input;
  const options = input.options.map((option) => `<option value="${escapeHtml(option.id)}">${escapeHtml(option.name)}</option>`).join("");
  const added = report.added.length === 0 ? "" : `
    <section class="ir-group">
      <h3>Added as Unplaced <span class="num">${report.added.length}</span></h3>
      <p class="ir-note">New tags in Excel. They sit in the Unplaced well until you drop them on a Sheet.</p>
      <ul class="ir-rows">${report.added.map((row) => `<li><b class="num">${escapeHtml(row.tag)}</b><span>${escapeHtml(row.block)}</span></li>`).join("")}</ul>
    </section>`;
  const skipped = report.skipped.length === 0 ? "" : `
    <section class="ir-group">
      <h3>Not imported <span class="num">${report.skipped.length}</span></h3>
      <ul class="ir-rows">${report.skipped
        .map((row) => `
        <li data-ir-row="${escapeHtml(row.tag)}">
          <b class="num">${escapeHtml(row.tag)}</b>
          <span class="ir-why">${escapeHtml(row.why)}</span>
          ${row.reason === "unknown-block" && options ? `<select class="p-input ir-pick" data-ir-block="${escapeHtml(row.tag)}" aria-label="Block for ${escapeHtml(row.tag)}"><option value="">Add as…</option>${options}</select>` : ""}
        </li>`)
        .join("")}</ul>
    </section>`;
  const canPick = report.skipped.some((row) => row.reason === "unknown-block");
  return `
    <div class="dialog-backdrop" data-import-review>
      <div class="dialog import-review" role="dialog" aria-modal="true" aria-labelledby="import-review-title">
        <div class="dialog-head">
          <h2 id="import-review-title">Imported from ${escapeHtml(input.source)}</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-ir-done aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub" data-ir-summary>${escapeHtml(importSummary(report))}. Plot applied everything else in the file.</p>
        <div class="ir-list">${added}${skipped}</div>
        <div class="dialog-actions">
          ${canPick ? `<button type="button" class="secondary" data-ir-add disabled>Add picked rows</button>` : ""}
          <button type="button" data-ir-done>Done</button>
        </div>
      </div>
    </div>`;
}

let mounted: HTMLElement | null = null;

export function closeImportReview(): void {
  mounted?.remove();
  mounted = null;
}

export function importReviewOpen(): boolean {
  return mounted !== null && mounted.isConnected;
}

/** Show the review. `onAdd` re-imports the picked rows with their Blocks. */
export function openImportReview(input: {
  report: ImportReport;
  options: readonly { id: string; name: string }[];
  source: string;
  onAdd: (blocks: Record<string, string>) => void;
}): void {
  closeImportReview();
  const host = document.createElement("div");
  host.innerHTML = renderImportReviewHtml(input);
  const root = host.firstElementChild as HTMLElement;
  document.body.append(root);
  mounted = root;
  const picks = (): Record<string, string> => {
    const out: Record<string, string> = {};
    root.querySelectorAll<HTMLSelectElement>("[data-ir-block]").forEach((select) => {
      if (select.value && select.dataset.irBlock) out[select.dataset.irBlock] = select.value;
    });
    return out;
  };
  const add = root.querySelector<HTMLButtonElement>("[data-ir-add]");
  root.addEventListener("change", () => {
    if (add) add.disabled = Object.keys(picks()).length === 0;
  });
  add?.addEventListener("click", () => {
    const blocks = picks();
    closeImportReview();
    input.onAdd(blocks);
  });
  root.querySelectorAll("[data-ir-done]").forEach((button) => button.addEventListener("click", closeImportReview));
  root.addEventListener("click", (event) => {
    if (event.target === root) closeImportReview();
  });
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeImportReview();
    }
  });
  (root.querySelector<HTMLElement>("[data-ir-block]") ?? root.querySelector<HTMLElement>(".dialog-actions [data-ir-done]"))?.focus();
}
