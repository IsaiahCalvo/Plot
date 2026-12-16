import type { LandingPlot, LandingSuite } from "../sheet/chrome-ui.ts";
import { icon } from "./icons.ts";
import { previewSlotHtml, rowIconThumbHtml, rowThumbHtml } from "./home-preview.ts";

/**
 * Home's Documents ledger, built as Survey's (src/home/DocumentsLedger.jsx,
 * KAL-907): one card, the rows on the left and a Preview pane on the right.
 * A click picks a row and the pane shows it; a double-click or Enter opens
 * it. Each row has one ⋯ button for its menu (Open, Share, Send and Archive), so no
 * icons sit on top of each other, and no row grows a hover tooltip.
 */

export function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The name a row shows: the Project's name, else the file's without .plt. */
export function docName(plot: LandingPlot): string {
  return plot.projectName || plot.name.replace(/\.plt$/i, "");
}

function dateOf(iso: string | undefined): Date | null {
  const at = iso ? new Date(iso) : null;
  return at && !Number.isNaN(at.getTime()) ? at : null;
}

/** Last edited's first line, as Survey's: the time ("4:41 PM"), or "—" when never saved. */
export function editedTime(iso: string | undefined): string {
  const at = dateOf(iso);
  return at ? at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "—";
}

/** Last edited's second line, and the Preview's date, as Survey's: "Dec 12, 2026". */
export function editedDate(iso: string | undefined): string {
  const at = dateOf(iso);
  return at ? at.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";
}

/**
 * A file's size as Survey's Size column words it (DocumentsLedger.jsx
 * formatSize): "812 B", "3.1 KB", "1.20 MB", "2.05 GB", in thousands. Blank
 * when the size is not known (a job on another computer).
 */
export function formatSize(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes)) return "";
  const n = Math.max(0, bytes);
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)} MB`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} KB`;
  return `${n} B`;
}

/** The Last edited cell: the time over the date, 11px on a 1.35 line, as Survey's. */
function editedCellHtml(iso: string | undefined): string {
  return `<span class="home-c-edited num"><span class="home-edited-time">${esc(editedTime(iso))}</span><span class="home-edited-date">${esc(editedDate(iso))}</span></span>`;
}

export type DocRowInput = {
  readonly picked: boolean;
  readonly current?: boolean;
  readonly suite?: LandingSuite;
  readonly canDelete: boolean;
};

/** The row's ⋯ menu, kept in the row so the keyboard reaches it; hidden until its button opens it. */
export function docMenuHtml(plot: LandingPlot, input: Pick<DocRowInput, "suite" | "canDelete">, withOpen = true): string {
  const name = docName(plot);
  const damaged = Boolean(plot.damage);
  const shared = input.suite && !damaged ? input.suite.sharedIn(plot) : "";
  const items = [
    !withOpen ? "" : `<button type="button" role="menuitem" class="home-menu-item" data-open-path="${esc(plot.path)}">${icon("file", 14)}<span>Open</span></button>`,
    input.suite && !damaged
      ? `<button type="button" role="menuitem" class="home-menu-item" data-suite-share="${esc(plot.path)}">${icon("users", 14)}<span>${shared ? "Change sharing…" : "Share in a Survey Project…"}</span></button>`
      : "",
    damaged ? "" : (["survey", "walkthru"] as const).map((target) =>
      `<button type="button" role="menuitem" class="home-menu-item" data-home-send="${target}" data-path="${esc(plot.path)}">${icon(target === "survey" ? "sendSurvey" : "sendWalkthru", 14)}<span>Send to ${target === "survey" ? "Survey" : "Walkthru"}</span></button>`
    ).join(""),
    input.canDelete
      ? `<button type="button" role="menuitem" class="home-menu-item" data-delete-plot="${esc(plot.path)}" data-delete-plot-name="${esc(name)}">${icon("clock", 14)}<span>Archive</span></button>`
      : "",
  ].join("");
  return `<div class="home-menu" role="menu" aria-label="${esc(name)}" hidden>${items}</div>`;
}

/** The ⋯ button: 24px in a row, 28px beside the Preview's Open; a 14px glyph in both, as Survey's. */
export function moreButtonHtml(name: string): string {
  return `<button type="button" class="home-icon-btn home-row-more" data-home-menu aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(name)}">${icon("more", 14)}</button>`;
}

/**
 * One Document row, Survey's columns exactly (KAL-907, owner 2026-12-12):
 * the select column (empty; Plot has no select mode), the page picture, File,
 * Project, Last edited (time over date), Size and the ⋯. No status or badge
 * column: only a file that will not open says so, beside its name.
 */
export function docRowHtml(plot: LandingPlot, input: DocRowInput): string {
  const name = docName(plot);
  const damaged = Boolean(plot.damage);
  const label = damaged ? `${name}. ${String(plot.damage)}` : name;
  return `
          <li class="home-row${input.picked ? " is-picked" : ""}" data-home-doc="${esc(plot.path)}">
            <button type="button" class="home-row-main home-doc-grid${damaged ? " is-damaged" : ""}" data-home-pick="${esc(plot.path)}" aria-pressed="${input.picked}" aria-label="${esc(label)}">
              <span class="home-c-check"></span>
              <span class="home-c-thumb">${damaged || !plot.path ? rowIconThumbHtml(damaged ? "warn" : "file") : rowThumbHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt })}</span>
              <span class="home-c-file landing-row-name"><span class="landing-row-title">${esc(name)}</span>${damaged ? `<span class="ip-badge is-error">Damaged</span>` : ""}</span>
              <span class="home-c-project landing-row-job">${esc(plot.projectLabel ?? plot.jobFolder ?? "")}</span>
              ${editedCellHtml(plot.modifiedAt)}
              <span class="home-c-size num">${esc(formatSize(plot.bytes))}</span>
              <span class="home-c-more"></span>
            </button>${moreButtonHtml(name)}${docMenuHtml(plot, input)}
          </li>`;
}

/**
 * A job saved on another computer, in the same columns: its icon, name,
 * Project and when it was saved; no size until it is here. The row is not a
 * button (it can't open here); the ⋯ column holds Copy to this device.
 */
export function docRemoteRowHtml(plot: LandingPlot): string {
  const name = docName(plot);
  const id = plot.remote?.id ?? "";
  const copy = plot.remote?.available
    ? `<button type="button" class="home-icon-btn home-row-more landing-copy" data-suite-copy="${esc(id)}" aria-label="Copy ${esc(name)} to this device" data-tip="Copy to this device">${icon("fileDown", 14)}</button>`
    : "";
  return `
          <li class="home-row is-remote" data-elsewhere-job="${esc(id)}">
            <div class="home-row-main home-doc-grid">
              <span class="home-c-check"></span>
              <span class="home-c-thumb">${rowIconThumbHtml("file")}</span>
              <span class="home-c-file landing-row-name"><span class="landing-row-title">${esc(name)}</span>${plot.remote?.available ? "" : `<span class="home-row-note">File pending</span>`}</span>
              <span class="home-c-project landing-row-job">${esc(plot.projectLabel ?? "")}</span>
              ${editedCellHtml(plot.modifiedAt)}
              <span class="home-c-size num">${esc(formatSize(plot.bytes))}</span>
              <span class="home-c-more"></span>
            </div>${copy}
          </li>`;
}

/**
 * The Preview pane for a picked Document, Survey's (DocumentsLedger.jsx,
 * KAL-907 round 3): the label and its 24px close, the name (15/700, one
 * line), a line of Project · size · pages, the page on white paper, then the
 * facts in Survey's order (Last edited; Plot keeps no Created or Last opened
 * date) and where it is shared, and at the foot Open file filling the width,
 * the 28px Share (signed in) and the 28px ⋯ in Download's place (Plot has no
 * download from Home), then "Double-click a row to open it".
 */
export function docPreviewHtml(plot: LandingPlot, input: Pick<DocRowInput, "suite" | "canDelete">): string {
  const name = docName(plot);
  const project = plot.projectLabel ?? "";
  const shared = input.suite && !plot.damage ? input.suite.sharedIn(plot) : "";
  const pages = plot.share?.sheets;
  const size = formatSize(plot.bytes);
  const meta = [project, size, pages ? `${pages} ${pages === 1 ? "page" : "pages"}` : ""].filter(Boolean).join(" · ");
  const picture = plot.damage
    ? `<div class="home-preview-page is-note"><span class="home-preview-note">${esc(String(plot.damage))}</span></div>`
    : plot.remote
      ? `<div class="home-preview-page is-note"><span class="home-preview-note">Copy it to this device to see its pages.</span></div>`
      : previewSlotHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt }, `${name}, first floor plan`);
  const facts = [
    ["Last edited", editedDate(plot.modifiedAt) || "—"],
    shared ? ["Shared in", shared] : null,
  ].filter((row): row is [string, string] => Boolean(row));
  const share = input.suite && !plot.damage && !plot.remote
    ? `<button type="button" class="home-icon-btn home-preview-share" data-suite-share="${esc(plot.path)}" aria-label="${shared ? `Shared in ${esc(shared)}. Change sharing` : "Share"}">${icon("share", 16)}</button>`
    : "";
  return `
        <aside class="home-preview" data-home-preview aria-label="${esc(name)}">
          <div class="home-preview-head">
            <span class="home-section-label">Preview</span>
            <button type="button" class="home-icon-btn home-preview-close" data-home-preview-close aria-label="Close preview">${icon("x", 13)}</button>
          </div>
          <h2 class="home-preview-title">${esc(name)}</h2>
          ${meta ? `<p class="home-preview-meta">${esc(meta)}</p>` : ""}
          ${picture}
          <dl class="home-facts">${facts.map(([term, value]) => `<div><dt>${esc(term)}</dt><dd class="num">${esc(value)}</dd></div>`).join("")}</dl>
          <div class="home-preview-actions">
            ${plot.remote ? "" : `<button type="button" class="p-btn is-primary home-preview-open" data-home-open-picked="${esc(plot.path)}">Open file</button>`}
            ${share}
            ${plot.remote || (plot.damage && !input.canDelete) ? "" : `<span class="home-menu-anchor">${moreButtonHtml(name)}${docMenuHtml(plot, input, false)}</span>`}
          </div>
          <p class="home-preview-hint">Double-click a row to open it</p>
        </aside>`;
}
