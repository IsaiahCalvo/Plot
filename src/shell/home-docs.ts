import type { LandingPlot, LandingSuite } from "../sheet/chrome-ui.ts";
import { icon } from "./icons.ts";
import { previewSlotHtml, rowIconThumbHtml, rowThumbHtml } from "./home-preview.ts";
import { checkBoxHtml, DEFAULT_COLUMNS, homeLedgerColumns, labelCellHtml, relativeTime, type HomeColumn, type HomeDensity } from "./home-ledger.ts";
import { docKey } from "./home-marks.ts";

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

/** The Last edited cell: the time over the date, 11px on a 1.35 line, as Survey's; Compact gives the relative time on one line. */
function editedCellHtml(iso: string | undefined, compact = false): string {
  if (compact) return `<span class="home-c-edited home-rel-time num">${esc(relativeTime(iso) || "—")}</span>`;
  return `<span class="home-c-edited num"><span class="home-edited-time">${esc(editedTime(iso))}</span><span class="home-edited-date">${esc(editedDate(iso))}</span></span>`;
}

/**
 * How the rows are drawn (KAL-907 round 4): the columns that fit (the
 * visible ones less those dropped for room), the list size, and Select mode.
 */
export type RowLook = {
  readonly keys: readonly HomeColumn[];
  readonly density: Exclude<HomeDensity, "tiles">;
  readonly selectMode: boolean;
  readonly checked: boolean;
};

export const DEFAULT_LOOK: RowLook = { keys: homeLedgerColumns({ visible: DEFAULT_COLUMNS }).keys, density: "medium", selectMode: false, checked: false };

/** One column's cell in a row, Survey's homeCell: Project 12px, the dates relative, Size in even figures; Labels' cell holds its place under the labels button. */
function columnCellHtml(key: HomeColumn, plot: LandingPlot, look: RowLook): string {
  if (key === "project") return `<span class="home-c-project landing-row-job">${esc(plot.projectLabel ?? plot.jobFolder ?? "")}</span>`;
  if (key === "opened") return `<span class="home-c-opened home-rel-time num">${esc(relativeTime(plot.openedAt) || "—")}</span>`;
  if (key === "created") return `<span class="home-c-created home-rel-time num">${esc(relativeTime(plot.createdAt) || "—")}</span>`;
  if (key === "edited") return editedCellHtml(plot.modifiedAt, look.density === "compact");
  if (key === "size") return `<span class="home-c-size num">${esc(formatSize(plot.bytes))}</span>`;
  return `<span class="home-c-labels"></span>`;
}

/** The buttons laid over a row: its check in Select mode, and its Labels cell. */
function rowOverlaysHtml(plot: LandingPlot, look: RowLook): string {
  const name = docName(plot);
  const check = look.selectMode ? checkBoxHtml({ state: look.checked ? "true" : "false", label: `Select ${name}`, attr: `data-home-check="${esc(docKey(plot))}"` }) : "";
  const labels = look.keys.includes("labels") ? labelCellHtml(docKey(plot), plot.labels ?? [], look.density === "compact", name) : "";
  return `${check ? `<span class="home-row-check">${check}</span>` : ""}${labels ? `<span class="home-row-labels">${labels}</span>` : ""}`;
}

export type DocRowInput = {
  readonly picked: boolean;
  readonly current?: boolean;
  readonly suite?: LandingSuite;
  readonly canDelete: boolean;
  readonly look?: RowLook;
};

/**
 * The row's ⋯ menu (KAL-907 round 5, P11/P41, decision 5): Survey's items,
 * order, words, glyphs and separator. Open only for a file kept on this
 * device (Survey's rule; a double-click opens any row); Rename, Duplicate,
 * Add label… or Edit labels…, Download, Send to Survey and Send to Walkthru
 * (Survey shows no glyph on a Send row, an empty slot keeps the words in
 * line), Share, Move to project… and Copy to project…, then a line and
 * Delete in red (it goes to Archive, with Undo). Kept in the row so the
 * keyboard reaches it; hidden until its button opens it.
 */
export function docMenuHtml(plot: LandingPlot, input: Pick<DocRowInput, "suite" | "canDelete">, withOpen = true): string {
  const name = docName(plot);
  const damaged = Boolean(plot.damage);
  const path = esc(plot.path);
  const row = (glyph: Parameters<typeof icon>[0] | null, label: string, attr: string, danger = false) =>
    `<button type="button" role="menuitem" class="home-menu-item${danger ? " is-danger" : ""}" ${attr}>${glyph ? icon(glyph, 14) : '<span class="home-menu-gap" aria-hidden="true"></span>'}<span>${label}</span></button>`;
  const onDevice = !plot.share?.suite?.projectId;
  const items = [
    row("sDoc", "Details", `data-home-details="${path}"`).replace('class="home-menu-item"', 'class="home-menu-item home-phone-only"'),
    withOpen && onDevice ? row("sOpen", "Open", `data-open-path="${path}"`) : "",
    damaged ? "" : row("sEdit", "Rename", `data-home-rename="${path}"`),
    damaged ? "" : row("sDuplicate", "Duplicate", `data-home-duplicate="${path}"`),
    row("sTag", (plot.labels ?? []).length ? "Edit labels…" : "Add label…", `data-home-labels="${esc(docKey(plot))}"`),
    damaged ? "" : row("sDownload", "Download", `data-home-download="${path}"`),
    damaged ? "" : (["survey", "walkthru"] as const).map((target) => row(null, `Send to ${target === "survey" ? "Survey" : "Walkthru"}`, `data-home-send="${target}" data-path="${path}"`)).join(""),
    input.suite && !damaged ? row("sShare", "Share", `data-suite-share="${path}"`) : "",
    damaged ? "" : row("sMoveTo", "Move to project…", `data-home-move="${path}"`),
    damaged ? "" : row("sCopy", "Copy to project…", `data-home-copy="${path}"`),
    input.canDelete ? `<div class="home-menu-sep" role="separator"></div>${row("sTrash", "Delete", `data-delete-plot="${path}" data-delete-plot-name="${esc(name)}"`, true)}` : "",
  ].join("");
  return `<div class="home-menu" role="menu" aria-label="${esc(name)}" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span>${items}</div>`;
}

/** The ⋯ button: 24px in a row, 28px beside the Preview's Open; a 14px glyph in both, as Survey's. */
export function moreButtonHtml(name: string): string {
  return `<button type="button" class="home-icon-btn home-row-more" data-home-menu aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(name)}">${icon("sMore", 14)}</button>`;
}

/**
 * One Document row, Survey's columns (KAL-907 round 4): the select column
 * (its check in Select mode), the page picture, File, then the columns that
 * are shown and fit (Project, Last opened, Created, Last edited, Size,
 * Labels) and the ⋯. No status or badge column: only a file that will not
 * open says so, beside its name. The row is a grid of the list's columns, so
 * the check and the Labels button, laid over it, sit in their own columns.
 */
export function docRowHtml(plot: LandingPlot, input: DocRowInput): string {
  const look = input.look ?? DEFAULT_LOOK;
  const name = docName(plot);
  const damaged = Boolean(plot.damage);
  const label = damaged ? `${name}. ${String(plot.damage)}` : name;
  const on = look.selectMode ? look.checked : input.picked;
  return `
          <li class="home-row is-grid is-${look.density}${on ? " is-picked" : ""}" data-home-doc="${esc(plot.path)}">
            <button type="button" class="home-row-main home-doc-grid${damaged ? " is-damaged" : ""}" data-home-pick="${esc(plot.path)}" aria-pressed="${on}" aria-label="${esc(label)}">
              <span class="home-c-check"></span>
              <span class="home-c-thumb">${damaged || !plot.path ? rowIconThumbHtml(damaged ? "warn" : "file") : rowThumbHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt })}</span>
              <span class="home-c-file landing-row-name"><span class="landing-row-title">${esc(name)}</span>${damaged ? `<span class="ip-badge is-error">Damaged</span>` : ""}</span>
              ${look.keys.map((key) => columnCellHtml(key, plot, look)).join("")}
              <span class="home-c-more"></span>
            </button>${rowOverlaysHtml(plot, look)}${moreButtonHtml(name)}${docMenuHtml(plot, input)}
          </li>`;
}

/**
 * A job saved on another computer, in the same columns: its icon, name,
 * Project and when it was saved; no size until it is here. The row is not a
 * button (it can't open here); the ⋯ column holds Copy to this device.
 */
export function docRemoteRowHtml(plot: LandingPlot, look: RowLook = DEFAULT_LOOK): string {
  const name = docName(plot);
  const id = plot.remote?.id ?? "";
  const copy = plot.remote?.available
    ? `<button type="button" class="home-icon-btn home-row-more landing-copy" data-suite-copy="${esc(id)}" aria-label="Copy ${esc(name)} to this device" data-tip="Copy to this device">${icon("sDownload", 14)}</button>`
    : "";
  return `
          <li class="home-row is-grid is-${look.density} is-remote" data-elsewhere-job="${esc(id)}">
            <div class="home-row-main home-doc-grid">
              <span class="home-c-check"></span>
              <span class="home-c-thumb">${rowIconThumbHtml("file")}</span>
              <span class="home-c-file landing-row-name"><span class="landing-row-title">${esc(name)}</span>${plot.remote?.available ? "" : `<span class="home-row-note">File pending</span>`}</span>
              ${look.keys.map((key) => columnCellHtml(key, plot, look)).join("")}
              <span class="home-c-more"></span>
            </div>${look.keys.includes("labels") ? `<span class="home-row-labels">${labelCellHtml(docKey(plot), plot.labels ?? [], look.density === "compact", name)}</span>` : ""}${copy}
          </li>`;
}

/**
 * Tiles (Survey's HomeTiles): a card per document with its first page 150px
 * tall, the name 12/600 and a line of detail under it, and up to three
 * labels; the ⋯ sits at the picture's foot. A click picks it, a double-click
 * opens it, as a row.
 */
export function docTileHtml(plot: LandingPlot, input: DocRowInput & { meta: string }): string {
  const look = input.look ?? DEFAULT_LOOK;
  const name = docName(plot);
  const damaged = Boolean(plot.damage);
  const on = look.selectMode ? look.checked : input.picked;
  const labels = plot.labels ?? [];
  const thumb = damaged || !plot.path || plot.remote ? rowIconThumbHtml(damaged ? "warn" : "file") : rowThumbHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt });
  const check = look.selectMode && !plot.remote ? `<span class="home-tile-check">${checkBoxHtml({ state: look.checked ? "true" : "false", label: `Select ${name}`, attr: `data-home-check="${esc(docKey(plot))}"` })}</span>` : "";
  const body = `<span class="home-tile-thumb">${thumb}</span>
              <span class="home-tile-foot"><span class="home-tile-name">${esc(name)}</span><span class="home-tile-meta">${esc(input.meta)}</span>${labels.length ? `<span class="home-tile-labels">${labels.slice(0, 3).map((label) => `<span class="home-label-chip">${esc(label)}</span>`).join("")}</span>` : ""}</span>`;
  if (plot.remote) {
    return `
          <li class="home-tile is-remote" data-elsewhere-job="${esc(plot.remote.id)}">
            <div class="home-tile-main">${body}</div>
          </li>`;
  }
  return `
          <li class="home-tile${on ? " is-picked" : ""}" data-home-doc="${esc(plot.path)}">
            <button type="button" class="home-tile-main${damaged ? " is-damaged" : ""}" data-home-pick="${esc(plot.path)}" aria-pressed="${on}" aria-label="${esc(damaged ? `${name}. ${String(plot.damage)}` : name)}">${body}</button>${check}${moreButtonHtml(name).replace("home-row-more", "home-row-more home-tile-more")}${docMenuHtml(plot, input)}
          </li>`;
}

/**
 * The Preview pane for a picked Document, Survey's (DocumentsLedger.jsx,
 * KAL-907 rounds 3 and 4): the label and its 24px close, the name (15/700,
 * one line), a line of Project · size · pages, the page on white paper, then
 * the facts in Survey's order (Last edited, Created, Last opened, Labels)
 * and where it is shared, and at the foot Open file filling the width, then
 * the 28px Share (signed in) and the 28px Download (the drawing PDF), then
 * "Double-click a row to open it".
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
  const fact = (term: string, value: string) => `<div><dt>${esc(term)}</dt><dd class="num">${esc(value)}</dd></div>`;
  const facts = [
    fact("Last edited", editedDate(plot.modifiedAt) || "—"),
    fact("Created", editedDate(plot.createdAt) || "—"),
    fact("Last opened", relativeTime(plot.openedAt) || "Not opened yet"),
    `<div><dt>Labels</dt><dd class="home-preview-labels">${labelCellHtml(docKey(plot), plot.labels ?? [], false, name)}</dd></div>`,
    shared ? fact("Shared in", shared) : "",
  ].join("");
  const share = input.suite && !plot.damage && !plot.remote
    ? `<button type="button" class="home-icon-btn home-preview-share" data-suite-share="${esc(plot.path)}" aria-label="${shared ? `Shared in ${esc(shared)}. Change sharing` : "Share"}" data-tip="Share">${icon("sShare", 16)}</button>`
    : "";
  const download = !plot.damage && !plot.remote
    ? `<button type="button" class="home-icon-btn home-preview-share home-preview-download" data-home-download="${esc(plot.path)}" aria-label="Download" data-tip="Download PDF">${icon("sDownload", 16)}</button>`
    : "";
  return `
        <aside class="home-preview" data-home-preview aria-label="${esc(name)}">
          <div class="home-preview-head">
            <span class="home-section-label">Preview</span>
            <button type="button" class="home-icon-btn home-preview-close" data-home-preview-close aria-label="Close preview">${icon("sClose", 13)}</button>
          </div>
          <h2 class="home-preview-title">${esc(name)}</h2>
          ${meta ? `<p class="home-preview-meta">${esc(meta)}</p>` : ""}
          ${picture}
          <dl class="home-facts">${facts}</dl>
          <div class="home-preview-actions">
            ${plot.remote ? "" : `<button type="button" class="p-btn is-primary home-preview-open" data-home-open-picked="${esc(plot.path)}">Open file</button>`}
            ${share}
            ${download}
          </div>
          <p class="home-preview-hint">Double-click a row to open it</p>
        </aside>`;
}

/**
 * Survey's EmptyState (HubShell.jsx, KAL-907 round 5 P58/P59): a 44px tile
 * (surface-3, a 1px line, 10px corners) holding the 20px glyph in its
 * content colour, the 13/600 line, a 12px muted sentence under it (at most
 * 320px), then one 28px primary button with its 11px glyph, or a quiet word
 * button. The list pads it 96px from the top (none yet) or 48px (none match).
 */
export function homeEmptyStateHtml(input: {
  glyph: "sDoc" | "sSearch" | "sTag" | "sShare" | "sUsers" | "sClock" | "sFolder";
  line: string;
  description?: string;
  action?: { label: string; attr: string };
  secondary?: { label: string; attr: string };
  pad?: 96 | 48;
}): string {
  const action = input.action ? `<button type="button" class="p-btn is-primary home-empty-action" ${input.action.attr}>${icon("sPlus", 11)}${esc(input.action.label)}</button>` : "";
  const secondary = input.secondary ? `<button type="button" class="home-ghost-btn" ${input.secondary.attr}>${esc(input.secondary.label)}</button>` : "";
  const words = input.description
    ? `<div class="home-empty-words"><p class="home-empty-line">${esc(input.line)}</p><p class="home-empty-note">${esc(input.description)}</p></div>`
    : `<p class="home-empty-line is-plain">${esc(input.line)}</p>`;
  return `<div class="home-empty" style="padding-top:${input.pad ?? 48}px" role="status"><div class="home-empty-in"><span class="home-empty-tile${input.glyph === "sDoc" ? " is-doc" : ""}" aria-hidden="true">${icon(input.glyph, 20)}</span>${words}${action}${secondary}</div></div>`;
}
