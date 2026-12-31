import type { LandingPlot, LandingSuite } from "../sheet/chrome-ui.ts";
import { icon } from "./icons.ts";
import { previewSlotHtml, rowIconThumbHtml, rowThumbHtml } from "./home-preview.ts";
import { checkBoxHtml, DEFAULT_COLUMNS, headCheckState, homeLedgerColumns, labelCellHtml, relativeTime, type HomeColumn, type HomeDensity } from "./home-ledger.ts";
import { docKey, markKey } from "./home-marks.ts";
import { userColorFill } from "../vendor/survey-feel/userColors.js";
import { accountInitials } from "./home.ts";
import { NOT_YOURS_TO_LOCK, type DocFacts } from "./home-online.ts";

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

/**
 * Survey's middle cut (fileNameDisplay.js splitSingleFileName, matrix 23):
 * a long name is split so its end always shows: at the last " - " style
 * separator, else about a third from the end at a space, _ - / . or ,. The
 * head gives way with an ellipsis; the tail never does.
 */
export function splitNameMiddle(name: string): { head: string; tail: string } {
  if (name.length <= 16) return { head: name, tail: "" };
  const seps: number[] = [];
  const sepRe = /\s[-–—|]\s/g;
  let match: RegExpExecArray | null;
  while ((match = sepRe.exec(name)) !== null) {
    if (match.index >= 4 && name.length - match.index >= 5) seps.push(match.index);
  }
  if (seps.length) {
    let cut = seps[seps.length - 1]!;
    if (seps.length >= 2 && name.length - cut < 12) {
      const prev = seps[seps.length - 2]!;
      if (name.length - prev <= 28) cut = prev;
    }
    return { head: name.slice(0, cut), tail: name.slice(cut) };
  }
  const targetTail = Math.min(18, Math.max(12, Math.floor(name.length * 0.35)));
  const baseCut = Math.max(6, name.length - targetTail);
  let cut = baseCut;
  for (let i = baseCut; i >= Math.max(6, baseCut - 4); i--) {
    if (/[\s_\-/.,]/.test(name[i]!)) { cut = i; break; }
  }
  if (cut === baseCut) {
    for (let i = baseCut + 1; i <= Math.min(name.length - 6, baseCut + 4); i++) {
      if (/[\s_\-/.,]/.test(name[i]!)) { cut = i; break; }
    }
  }
  return { head: name.slice(0, cut), tail: name.slice(cut) };
}

/**
 * A name in two spans, the head cut with an ellipsis and the tail kept whole.
 * The space before the tail stays with the head, so on a phone, where a long
 * name's tail takes a second line, that line starts flush.
 */
export function middleNameHtml(name: string): string {
  const cut = splitNameMiddle(name);
  const tail = cut.tail.trimStart();
  const head = name.slice(0, name.length - tail.length);
  return tail ? `<span class="home-name-head">${esc(head)}</span><span class="home-name-tail">${esc(tail)}</span>` : esc(name);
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

/** Edited on a project's page, Survey's shortWhen: "Today", "3d ago", then "Nov 2", with its year when that is another one. */
export function shortWhen(iso: string | undefined, now = Date.now()): string {
  const at = Date.parse(iso ?? "");
  if (!Number.isFinite(at) || at <= 0) return "—";
  const days = Math.floor((now - at) / 86_400_000);
  if (days <= 0) return "Today";
  const other = new Date(at).getFullYear() !== new Date(now).getFullYear();
  return days < 30 ? `${days}d ago` : new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", ...(other ? { year: "numeric" } : {}) });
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
  /** The phone card's line under the name (Survey's mobileDocMeta): Project · date · size. */
  readonly phoneMeta?: string;
  /** A project's own files: one line a row, Edited in few words (Survey's project page). */
  readonly project?: boolean;
};

export const DEFAULT_LOOK: RowLook = { keys: homeLedgerColumns({ visible: DEFAULT_COLUMNS }).keys, density: "medium", selectMode: false, checked: false };

/** One column's cell in a row, Survey's homeCell: Project 12px, the dates relative, Size in even figures; Labels' cell holds its place under the labels button. */
function columnCellHtml(key: HomeColumn, plot: LandingPlot, look: RowLook): string {
  if (key === "owner") {
    const who = plot.owner;
    return `<span class="home-c-owner">${who ? `<span class="home-avatar is-owner" style="background-color:${userColorFill(who.id)}" aria-hidden="true">${esc(accountInitials(who.face ?? who.name))}</span><span class="home-owner-name">${esc(who.name.split(" ")[0] ?? who.name)}</span>` : "—"}</span>`;
  }
  if (key === "project") return `<span class="home-c-project landing-row-job">${esc(plot.projectLabel ?? plot.jobFolder ?? "")}</span>`;
  if (key === "opened") return `<span class="home-c-opened home-rel-time num">${esc(relativeTime(plot.openedAt) || "—")}</span>`;
  if (key === "created") return `<span class="home-c-created home-rel-time num">${esc(relativeTime(plot.createdAt) || "—")}</span>`;
  if (key === "edited" && look.project) return `<span class="home-c-edited num">${esc(shortWhen(plot.modifiedAt))}</span>`;
  if (key === "edited") return editedCellHtml(plot.modifiedAt, look.density === "compact");
  if (key === "size") return `<span class="home-c-size num">${esc(formatSize(plot.bytes))}</span>`;
  return `<span class="home-c-labels"></span>`;
}

/**
 * The phone card's second and third lines (Survey's mobile-card-meta and
 * mobile-card-tags): Project · date · size in 11px, then up to three label
 * chips. Drawn only on a phone; the desktop row has its columns.
 */
function phoneLineHtml(plot: LandingPlot, look: RowLook): string {
  const labels = plot.labels ?? [];
  const chips = labels.length ? `<span class="home-phone-chips">${labels.slice(0, 3).map((label) => `<span class="home-label-chip">${esc(label)}</span>`).join("")}</span>` : "";
  return `<span class="home-phone-line" aria-hidden="true"><span class="home-phone-meta">${esc(look.phoneMeta || "No details")}</span>${chips}</span>`;
}

/** Survey's mobileDocMeta: the project, then Opened / Created when that is the sort (else the edit date), then the size. */
export function phoneMetaText(plot: LandingPlot, sort: string): string {
  const date = sort === "opened" && plot.openedAt ? `Opened ${relativeTime(plot.openedAt).toLowerCase()}`
    : sort === "created" && plot.createdAt ? `Created ${relativeTime(plot.createdAt).toLowerCase()}`
      : relativeTime(plot.modifiedAt);
  const size = plot.bytes ? formatSize(plot.bytes) : "";
  return [plot.projectLabel ?? "", date, size].filter(Boolean).join(" · ");
}

/** The buttons laid over a row: its check (home.css shows it in Select mode, and once two or more are picked), and its Labels cell. */
function rowOverlaysHtml(plot: LandingPlot, look: RowLook): string {
  const name = docName(plot);
  const check = checkBoxHtml({ state: look.checked ? "true" : "false", label: `Select ${name}`, attr: `data-home-check="${esc(docKey(plot))}"` });
  const labels = look.keys.includes("labels") ? labelCellHtml(markKey(plot), plot.labels ?? [], look.density === "compact", name) : "";
  return `<span class="home-row-check">${check}</span>${labels ? `<span class="home-row-labels">${labels}</span>` : ""}`;
}

export type DocRowInput = {
  readonly picked: boolean;
  readonly current?: boolean;
  readonly suite?: LandingSuite;
  readonly canDelete: boolean;
  readonly look?: RowLook;
};

/**
 * The row's ⋯ menu and its right-click: the one list and order all three apps
 * share (KAL-1001 A37). What a file can't take is left out; what this person
 * may not do shows dimmed and says why. Delete goes to Archive, with Undo.
 * Kept in the row so the keyboard reaches it; hidden until its button opens it.
 */
export function docMenuHtml(plot: LandingPlot, input: Pick<DocRowInput, "suite" | "canDelete">): string {
  const name = docName(plot);
  const facts = plot.facts ?? OWN_FILE;
  // A file that won't open, or one whose computer has not put it online yet: only what needs no file.
  const readable = !plot.damage && (!plot.remote || plot.remote.available);
  const path = esc(plot.path);
  const row = (glyph: Parameters<typeof icon>[0], label: string, attr: string, off = "", danger = false) =>
    `<button type="button" role="menuitem" class="home-menu-item${danger ? " is-danger" : ""}" ${off ? `aria-disabled="true" data-tip="${esc(off)}"` : attr}>${icon(glyph, 14)}<span>${label}</span></button>`;
  const locked = (verb: LockedVerb) => lockedReason([plot], verb) ?? "";
  // One group for each kind of job, with a line between them, as in Survey's and Walkthru's (KAL-1076).
  const items = [[
    row("sDoc", "Open", `data-open-path="${path}"`, plot.remote && !plot.remote.available ? FILE_PENDING : ""),
    row("sInfo", "Details", `data-home-details="${path}"`).replace('class="home-menu-item"', 'class="home-menu-item home-phone-only"'),
    readable && facts.edit ? row("sEdit", "Rename", `data-home-rename="${path}"`, locked("rename")) : "",
  ], [
    readable ? row("sDuplicate", "Duplicate", `data-home-duplicate="${path}"`) : "",
    readable ? row("sCopy", "Copy", `data-home-clip-copy="${path}"`) : "",
    row("sPaste", "Paste", `data-home-clip-paste="${path}"`, clip.held() ? "" : "Copy a document first"),
    row("sTag", (plot.labels ?? []).length ? "Edit labels…" : "Add label…", `data-home-labels="${esc(markKey(plot))}"`),
  ], [
    readable ? row("sDownload", "Export PDF", `data-home-download="${path}"`) : "",
    readable ? (["survey", "walkthru"] as const).map((target) => row(target === "survey" ? "surveyApp" : "walkthruApp", `Send to ${target === "survey" ? "Survey" : "Walkthru"}`, `data-home-send="${target}" data-path="${path}"`)).join("") : "",
    input.suite && readable ? row("sShare", "Invite people or copy link…", `data-suite-share="${path}"`) : "",
  ], [
    readable && facts.edit ? row("sMoveTo", "Move to project…", `data-home-move="${path}"`, locked("move")) : "",
    readable ? row("sCopyTo", "Copy to project…", `data-home-copy="${path}"`) : "",
    readable && facts.locking ? row(facts.lock ? "sLockOpen" : "sLock", facts.lock ? "Unlock document" : "Lock document", `data-home-lock="${path}"`, facts.locking === "own" ? "" : NOT_YOURS_TO_LOCK) : "",
    readable && facts.offline ? row("sOffline", OFFLINE_LABEL[facts.offline], `data-home-offline="${path}"`, facts.offline === "making" ? "It is being kept on this device now" : "") : "",
  ], [
    // A server from before Archive says neither yes nor no (locking is null): no Delete to offer on an online file.
    input.canDelete && (facts.remove || facts.locking) ? row("sTrash", "Delete", `data-delete-plot="${path}" data-delete-plot-name="${esc(name)}"`, facts.remove ? locked("delete") : NOT_YOURS_TO_DELETE, true) : "",
  ]].map((group) => group.join("")).filter(Boolean).join('<div class="home-menu-sep" role="separator"></div>');
  return `<div class="home-menu" role="menu" aria-label="${esc(name)}" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span>${items}</div>`;
}

/** A file kept only on this device, by its own person: everything is his to do. */
const OWN_FILE: DocFacts = { lock: null, locking: "own", edit: true, remove: true, offline: null };
export const FILE_PENDING = "The computer that shared this hasn't put its file online yet";
type LockedVerb = "rename" | "move" | "delete";
/**
 * Why these can't be renamed, moved or deleted: one is locked. The same rule and words in all three apps
 * (KAL-1001). A locked document still opens, copies, downloads and shares.
 */
export function lockedReason(plots: readonly Pick<LandingPlot, "facts">[], verb: LockedVerb): string | null {
  if (!plots.some((plot) => plot.facts?.lock)) return null;
  return plots.length > 1 ? `Some of these are locked. Unlock them to ${verb} them.` : `This document is locked. Unlock it to ${verb} it.`;
}
export const NOT_YOURS_TO_DELETE = "Only the project's owner or the person who shared it can delete it";
const OFFLINE_LABEL = { off: "Make available offline", making: "Making available offline…", on: "Remove offline copy" } as const;

/** Copy and Paste in the row menus (Survey's clipboardDoc): what Copy took, for the visit. */
let clipped: readonly string[] = [];
export const clip = {
  held: () => clipped.length > 0,
  take: (paths: readonly string[]) => { clipped = [...paths]; },
  paths: () => clipped,
};

/** The ⋯ button: 24px in a row, 28px beside the Preview's Open; a 14px glyph in both, as Survey's. */
export function moreButtonHtml(name: string): string {
  return `<button type="button" class="home-icon-btn home-row-more" data-home-menu aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(name)}" data-tip="More">${icon("sMore", 14)}</button>`;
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
  const pending = plot.remote !== undefined && !plot.remote.available;
  const label = damaged ? `${name}. ${String(plot.damage)}` : pending ? `${name}. ${FILE_PENDING}` : name;
  const on = look.selectMode ? look.checked : input.picked;
  // Under the name, where the count of Blocks goes: beside it, the badge left too little of the name to tell two apart.
  const below = look.density !== "compact" && !look.project;
  const note = damaged ? `<span class="${below ? "home-file-count" : "ip-badge"} is-error">Damaged</span>` : pending ? `<span class="home-row-note">File pending</span>` : offlineBadgeHtml(plot);
  return `
          <li class="home-row is-grid is-${look.density}${on ? " is-picked" : ""}" data-home-doc="${esc(plot.path)}">
            <button type="button" class="home-row-main home-doc-grid${damaged ? " is-damaged" : ""}" data-home-pick="${esc(plot.path)}" aria-pressed="${on}" aria-label="${esc(label)}">
              <span class="home-c-check"></span>
              <span class="home-c-thumb">${rowPictureHtml(plot)}</span>
              <span class="home-c-file landing-row-name" translate="no"><span class="landing-row-title">${middleNameHtml(name)}</span>${note}${blocksLineHtml(plot, look)}</span>
              ${look.keys.map((key) => columnCellHtml(key, plot, look)).join("")}
              <span class="home-c-more"></span>${phoneLineHtml(plot, look)}
            </button>${rowOverlaysHtml(plot, look)}${moreButtonHtml(name)}${docMenuHtml(plot, input)}
          </li>`;
}

/** The first page small, or an icon where there is none to draw (a damaged file, one not online yet). */
function rowPictureHtml(plot: LandingPlot): string {
  if (plot.damage || !plot.path || (plot.remote && !plot.remote.available)) return rowIconThumbHtml(plot.damage ? "warn" : "file");
  return rowThumbHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt });
}

/** Survey's badge beside a shared file's name: it is kept on this device too. */
function offlineBadgeHtml(plot: LandingPlot): string {
  return plot.facts?.offline === "on" ? `<span class="home-offline-badge" role="img" aria-label="Available offline on this device" data-tip="Available offline on this device">${icon("sOffline", 12)}</span>` : "";
}

/** "24 blocks" under the name (Survey's "24 marks"); nothing at 0 or in Compact, which has one line. */
function blocksLineHtml(plot: LandingPlot, look: RowLook): string {
  const count = plot.share?.devices ?? 0;
  return count > 0 && look.density !== "compact" && !look.project ? `<span class="home-file-count num">${count} ${count === 1 ? "block" : "blocks"}</span>` : "";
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
  const thumb = rowPictureHtml(plot);
  const check = look.selectMode ? `<span class="home-tile-check">${checkBoxHtml({ state: look.checked ? "true" : "false", label: `Select ${name}`, attr: `data-home-check="${esc(docKey(plot))}"` })}</span>` : "";
  const body = `<span class="home-tile-thumb">${thumb}</span>
              <span class="home-tile-foot"><span class="home-tile-name">${middleNameHtml(name)}</span><span class="home-tile-meta">${esc(input.meta)}</span>${labels.length ? `<span class="home-tile-labels">${labels.slice(0, 3).map((label) => `<span class="home-label-chip">${esc(label)}</span>`).join("")}</span>` : ""}</span>`;
  return `
          <li class="home-tile${on ? " is-picked" : ""}" data-home-doc="${esc(plot.path)}">
            <button type="button" class="home-tile-main${damaged ? " is-damaged" : ""}" data-home-pick="${esc(plot.path)}" aria-pressed="${on}" aria-label="${esc(damaged ? `${name}. ${String(plot.damage)}` : name)}">${body}</button>${check}${moreButtonHtml(name).replace("home-row-more", "home-row-more home-tile-more")}${docMenuHtml(plot, input)}
          </li>`;
}

/**
 * The Preview pane for a picked Document, Survey's (DocumentsLedger.jsx,
 * KAL-907 rounds 3 and 4): the label and its 24px close, the name (15/700,
 * one line), a line of Project · size · pages, the page on white paper, then
 * a shared file's Team and the facts, in Survey's order (Last edited, Created,
 * Last opened, Labels), and at the foot Open file filling the width, then
 * the 28px Share (signed in) and the 28px Download (the drawing PDF), then
 * "Double-click a row or press Enter to open it".
 */
export function docPreviewHtml(plot: LandingPlot, input: Pick<DocRowInput, "suite" | "canDelete">): string {
  const name = docName(plot);
  const project = plot.projectLabel ?? "";
  const shared = input.suite && !plot.damage ? input.suite.sharedIn(plot) : "";
  const pages = plot.share?.sheets;
  const size = formatSize(plot.bytes);
  const meta = [project, size, pagesText(pages)].filter(Boolean).join(" · ");
  const picture = plot.damage
    ? `<div class="home-preview-page is-note"><span class="home-preview-note">${esc(String(plot.damage))}</span></div>`
    : plot.remote && !plot.remote.available
      ? `<div class="home-preview-page is-note"><span class="home-preview-note">${FILE_PENDING}.</span></div>`
      : previewSlotHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt }, `${name}, first floor plan`);
  const fact = (term: string, value: string) => `<div><dt>${esc(term)}</dt><dd class="num">${esc(value)}</dd></div>`;
  const facts = [
    fact("Last edited", editedDate(plot.modifiedAt) || "—"),
    fact("Created", editedDate(plot.createdAt) || "—"),
    fact("Last opened", relativeTime(plot.openedAt) || "Not opened yet"),
    `<div><dt>Labels</dt><dd class="home-preview-labels">${labelCellHtml(markKey(plot), plot.labels ?? [], false, name)}</dd></div>`,
  ].join("");
  const readable = !plot.damage && (!plot.remote || plot.remote.available);
  const team = plot.share?.suite?.projectId && !plot.damage && input.suite ? teamHtml(plot.share.suite.projectId) : "";
  const share = input.suite && readable
    ? `<button type="button" class="home-icon-btn home-preview-share" data-suite-share="${esc(plot.path)}" aria-label="${shared ? `Shared in ${esc(shared)}. Change sharing` : "Invite people or copy link"}" data-tip="Invite people or copy link" data-tip-side="top">${icon("sShare", 16)}</button>`
    : "";
  const download = readable
    ? `<button type="button" class="home-icon-btn home-preview-share home-preview-download" data-home-download="${esc(plot.path)}" aria-label="Export PDF" data-tip="Export PDF" data-tip-side="top">${icon("sDownload", 16)}</button>`
    : "";
  return `
        <aside class="home-preview" data-home-preview aria-label="${esc(name)}">
          <div class="home-preview-head">
            <span class="home-section-label">Preview</span>
            <button type="button" class="home-icon-btn home-preview-close" data-home-preview-close aria-label="Close preview" data-tip="Close preview">${icon("sClose", 13)}</button>
          </div>
          <h2 class="home-preview-title">${esc(name)}</h2>
          ${meta ? `<p class="home-preview-meta">${esc(meta)}</p>` : ""}
          ${picture}
          ${team}
          <dl class="home-facts">${facts}</dl>
          <div class="home-preview-actions">
            <button type="button" class="p-btn is-primary home-preview-open" data-home-open-picked="${esc(plot.path)}"${readable || plot.damage ? "" : " disabled"}>Open file</button>
            ${share}
            ${download}
          </div>
          <p class="home-preview-hint">Double-click a row or press Enter to open it</p>
        </aside>`;
}

const pagesText = (pages: number | undefined): string => (pages ? `${pages} ${pages === 1 ? "page" : "pages"}` : "");

/** A Kal Voe project's people, read once per visit (Survey's documentTeamRows): owner first, then the rest. */
export type TeamRow = { readonly name: string; readonly role: string; readonly you: boolean; readonly fill: string; readonly initials: string };
const teams = new Map<string, readonly TeamRow[] | "loading" | "failed">();

export function projectTeam(projectId: string): readonly TeamRow[] | "loading" | "failed" | undefined {
  return teams.get(projectId);
}

export function setProjectTeam(projectId: string, rows: readonly TeamRow[] | "loading" | "failed"): void {
  teams.set(projectId, Array.isArray(rows) ? [...rows].sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner")) : rows);
}

/**
 * The Preview's Team (Survey's, DocumentsLedger.jsx 1999-2008; KAL-907 round 5 P56): the 11px
 * heading, then each person, a 22px picture and the name 12/600, "(you)" after yours and Owner
 * in 11px beside the owner. Only a file in a Kal Voe project has a team; one kept on this device
 * has none, as Survey's.
 */
export function teamHtml(projectId: string): string {
  const rows = teams.get(projectId);
  const body = Array.isArray(rows)
    ? rows.map((person) => `<div class="home-team-row"><span class="home-avatar is-small" style="background-color:${esc(person.fill)}" aria-hidden="true">${esc(person.initials)}</span><span class="home-team-name">${esc(person.you ? `${person.name} (you)` : person.name)}</span>${person.role === "owner" && person.name !== "Owner" ? '<span class="home-team-role">Owner</span>' : ""}</div>`).join("")
    : rows === "failed"
      ? '<p class="home-team-note">Plot couldn\'t load the team.</p>'
      : '<div class="home-team-row is-loading" aria-hidden="true"><span class="home-avatar is-small"></span><span class="home-team-bar"></span></div>';
  return `<section class="home-preview-team" data-home-team="${esc(projectId)}"><h3 class="home-section-label">Team</h3><div class="home-team-rows">${body}</div></section>`;
}

/**
 * Survey's EmptyState (HubShell.jsx, KAL-907 round 5 P58/P59): a 44px tile
 * (surface-3, a 1px line, 10px corners) holding the 20px glyph in its
 * content colour, the 13/600 line, a 12px muted sentence under it (at most
 * 320px), then one 28px primary button with its 11px glyph, or a quiet word
 * button. The list pads it 96px from the top (none yet) or 48px (none match).
 */
export function homeEmptyStateHtml(input: {
  glyph: "sDoc" | "sSearch" | "sTag" | "sShare" | "sUsers" | "sClock" | "sFolder" | "sTemplate" | "sLibrary" | "sFilter";
  line: string;
  description?: string;
  action?: { label: string; attr: string; glyph?: "sPlus" | "sDoc" | null };
  secondary?: { label: string; attr: string };
  pad?: 96 | 48;
}): string {
  const action = input.action ? `<button type="button" class="p-btn is-primary home-empty-action" ${input.action.attr}>${input.action.glyph === null ? "" : icon(input.action.glyph ?? "sPlus", 11)}${esc(input.action.label)}</button>` : "";
  const secondary = input.secondary ? `<button type="button" class="home-ghost-btn" ${input.secondary.attr}>${esc(input.secondary.label)}</button>` : "";
  const words = input.description
    ? `<div class="home-empty-words"><p class="home-empty-line">${esc(input.line)}</p><p class="home-empty-note">${esc(input.description)}</p></div>`
    : `<p class="home-empty-line is-plain">${esc(input.line)}</p>`;
  return `<div class="home-empty" style="padding-top:${input.pad ?? 48}px" role="status"><div class="home-empty-in"><span class="home-empty-tile${input.glyph === "sDoc" ? " is-doc" : input.glyph === "sTemplate" ? " is-template" : ""}" aria-hidden="true">${icon(input.glyph, 20)}</span>${words}${action}${secondary}</div></div>`;
}

/** What a person typed, under "No … match your search", so a slip shows (KAL-1003). */
export function searchedFor(query: string): string {
  return `You searched for “${query.trim()}”.`;
}

/** A list that could not load, in Survey's words and with its one button. */
export function homeLoadErrorHtml(name: string): string {
  return `<section class="home-load-error" role="alert"><p>Couldn't load ${name === "archive" ? "Archive" : esc(name)}. Check your connection and try again.</p><button type="button" class="p-btn is-primary home-empty-action" data-home-reload>Try again</button></section>`;
}

/**
 * Survey's "N selected" pane (DocumentsLedger.jsx documents-bulk-pane, P18):
 * the Preview's place while two or more documents are picked with Ctrl or
 * Shift: the count and its ×, up to three first pages stacked 10px apart,
 * up to four names and "and N more", then the actions as menu rows:
 * Download, Move to project…, Copy to project…, Duplicate, Add labels…,
 * Share (one at a time in Plot) and Delete.
 */
export function bulkPaneHtml(plots: readonly LandingPlot[], input: { canDelete: boolean; canShare: boolean }): string {
  const sheets = plots.slice(0, 3).reverse().map((plot, index, shown) => {
    const shift = (shown.length - 1 - index) * 10;
    return `<div class="home-bulk-sheet" style="transform:translate(${shift}px, ${-shift}px)">${rowPictureHtml(plot)}</div>`;
  }).join("");
  const names = plots.slice(0, 4).map((plot) => `<li>${esc(docName(plot))}</li>`).join("") + (plots.length > 4 ? `<li class="is-meta">and ${plots.length - 4} more</li>` : "");
  const row = (attr: string, glyph: Parameters<typeof icon>[0], label: string, danger = false, off = "") =>
    `<button type="button" class="home-menu-item${danger ? " is-danger" : ""}" ${attr}${off ? ` aria-disabled="true" data-tip="${esc(off)}" data-tip-side="top"` : ""}>${icon(glyph, 14)}<span>${label}</span></button>`;
  return `<aside class="home-preview home-bulk-pane" aria-label="${plots.length} documents selected" data-home-bulk-pane>
          <div class="home-preview-head"><span class="home-bulk-count">${plots.length} documents selected</span><button type="button" class="home-icon-btn home-preview-close" data-home-clear-selection aria-label="Clear selection" data-tip="Clear selection">${icon("sClose", 13)}</button></div>
          <div class="home-bulk-stack" aria-hidden="true">${sheets}</div>
          <ul class="home-bulk-names">${names}</ul>
          <div class="home-bulk-fill"></div>
          <div class="home-bulk-actions">
            ${row("data-home-bulk-download", "sDownload", "Export PDFs")}
            ${row("data-home-bulk-move", "sMoveTo", "Move to project…", false, lockedReason(plots, "move") ?? "")}
            ${row("data-home-bulk-copy", "sCopyTo", "Copy to project…")}
            ${row("data-home-bulk-duplicate", "sDuplicate", "Duplicate")}
            ${row("data-home-bulk-labels", "sTag", "Add labels…")}
            ${input.canShare ? row("data-home-bulk-share", "sShare", "Invite people or copy link…", false, "Plot shares one document at a time") : ""}
            ${input.canDelete ? row("data-home-bulk-archive", "sTrash", "Delete", true, lockedReason(plots, "delete") ?? "") : ""}
          </div>
        </aside>`;
}

/** Right-click inside a selection of two or more: the row menu's order, less what takes one document (Survey's). */
export function bulkMenuHtml(plots: readonly LandingPlot[], input: { canDelete: boolean; canShare: boolean }): string {
  const count = plots.length;
  const row = (attr: string, glyph: Parameters<typeof icon>[0], label: string, danger = false, off = "") =>
    `<button type="button" role="menuitem" class="home-menu-item${danger ? " is-danger" : ""}" ${off ? `aria-disabled="true" data-tip="${esc(off)}"` : attr}>${icon(glyph, 14)}<span>${label}</span></button>`;
  return `<div class="home-menu home-bulk-menu" role="menu" aria-label="${count} documents selected" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span>${[
    row("data-home-bulk-duplicate", "sDuplicate", "Duplicate"),
    row("data-home-bulk-labels", "sTag", "Add labels…"),
    row("data-home-bulk-download", "sDownload", "Export PDFs"),
    input.canShare ? `<button type="button" role="menuitem" class="home-menu-item" aria-disabled="true" data-tip="Plot shares one document at a time">${icon("sShare", 14)}<span>Invite people or copy link…</span></button>` : "",
    row("data-home-bulk-move", "sMoveTo", "Move to project…", false, lockedReason(plots, "move") ?? ""),
    row("data-home-bulk-copy", "sCopyTo", "Copy to project…"),
    input.canDelete ? `<div class="home-menu-sep" role="separator"></div>${row("data-home-bulk-archive", "sTrash", `Delete ${count} documents`, true, lockedReason(plots, "delete") ?? "")}` : "",
  ].join("")}</div>`;
}

/**
 * Archive, Survey's (ArchiveScreen.jsx, P61 and matrix 56-60): the same
 * ledger as Documents (the 32px check column, the page picture, File, Type,
 * Archived), search in the head, a Sort menu, "N items", Select with Restore
 * and Delete forever, and a Preview pane with Restore and Delete forever.
 */
export type ArchiveType = "all" | "documents" | "projects";
const ARCHIVE_TYPES: readonly (readonly [ArchiveType, string])[] = [["all", "All"], ["documents", "Documents"], ["projects", "Projects"]];
export type ArchiveView = {
  readonly query: string;
  readonly sort: "archived" | "name";
  /** Which way round; without it, each sort's first way: names A to Z, the newest archived first. */
  readonly dir?: "asc" | "desc";
  readonly selectMode: boolean;
  readonly selected: ReadonlySet<string>;
  readonly picked: string | null;
  readonly previewClosed?: boolean;
  /** Which kind shows (Survey's "All types"). */
  readonly type?: ArchiveType;
  readonly archivedAt: Readonly<Record<string, string>>;
};

export function archiveMatches(plots: readonly LandingPlot[], view: Pick<ArchiveView, "query" | "sort" | "dir" | "type" | "archivedAt">): LandingPlot[] {
  const words = view.query.toLowerCase().split(/\s+/).filter(Boolean);
  const type = view.type ?? "all";
  const shown = plots.filter((plot) => (type === "all" || (type === "projects") === Boolean(plot.archivedProject)) && words.every((word) => `${docName(plot)} ${plot.projectLabel ?? ""}`.toLowerCase().includes(word)));
  const sign = archiveDir(view) === "asc" ? 1 : -1;
  const byName = (a: LandingPlot, b: LandingPlot) => docName(a).localeCompare(docName(b));
  return [...shown].sort((a, b) => view.sort === "name"
    ? sign * byName(a, b)
    : sign * (view.archivedAt[a.path] ?? "").localeCompare(view.archivedAt[b.path] ?? "") || byName(a, b));
}

/** The way round a list is sorted: names open A to Z, dates newest first (Survey's nextSortState). */
export function archiveDir(view: Pick<ArchiveView, "sort" | "dir">): "asc" | "desc" {
  return view.dir ?? (view.sort === "name" ? "asc" : "desc");
}

/** Plot deletes nothing by a clock, so Archive's Days remaining says so. */
const KEPT = "Kept until you delete it";
/** A project is Survey's to keep: 30 days, then its own clean-up deletes it (archiveContract.js, KAL-1001 E80). */
const PROJECT_DAYS = 30;
export function archiveTimeLeft(plot: LandingPlot, at: string | undefined, now = Date.now()): { text: string; soon: boolean } {
  const start = Date.parse(at ?? "");
  if (!plot.archivedProject || Number.isNaN(start)) return { text: plot.archivedProject ? `${PROJECT_DAYS} days` : KEPT, soon: false };
  const days = Math.max(0, Math.ceil(PROJECT_DAYS - (now - start) / 86_400_000));
  return { text: days === 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"}`, soon: days <= 3 };
}
const archiveKind = (plot: LandingPlot): string => (plot.archivedProject ? "Project" : "Document");

/** An archived row's ⋯ menu and right-click: Restore, then Delete forever. */
function archiveMenuHtml(plot: LandingPlot): string {
  const path = esc(plot.path);
  return `<div class="home-menu" role="menu" aria-label="${esc(docName(plot))}" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span><button type="button" role="menuitem" class="home-menu-item" data-home-restore="${path}">${icon("sRestore", 14)}<span>Restore</span></button><div class="home-menu-sep" role="separator"></div><button type="button" role="menuitem" class="home-menu-item is-danger" data-delete-plot="${path}">${icon("sTrash", 14)}<span>Delete forever</span></button></div>`;
}

function archiveRowHtml(plot: LandingPlot, view: ArchiveView): string {
  const name = docName(plot);
  const checked = view.selected.has(plot.path);
  const on = view.selectMode ? checked : plot.path === view.picked;
  const check = view.selectMode ? `<span class="home-row-check">${checkBoxHtml({ state: checked ? "true" : "false", label: `Select ${name}`, attr: `data-home-archive-check="${esc(plot.path)}"` })}</span>` : "";
  const at = view.archivedAt[plot.path];
  const left = archiveTimeLeft(plot, at);
  return `
          <li class="home-row is-grid is-medium${on ? " is-picked" : ""}" data-home-archived="${esc(plot.path)}">
            <button type="button" class="home-row-main home-archive-grid" data-home-archive-pick="${esc(plot.path)}" aria-pressed="${on}" aria-label="${esc(name)}">
              <span class="home-c-check"></span>
              <span class="home-c-thumb">${plot.archivedProject ? rowIconThumbHtml("sFolder") : plot.remote ? rowIconThumbHtml("file") : rowPictureHtml(plot)}</span>
              <span class="home-c-file landing-row-name" translate="no"><span class="landing-row-title">${middleNameHtml(name)}</span></span>
              <span class="home-c-type">${archiveKind(plot)}</span>
              <span class="home-c-archived num">${esc(editedDate(at) || "—")}</span>
              <span class="home-c-days${left.soon ? " is-soon" : ""}">${left.text}</span>
              <span class="home-c-more"></span>
              <span class="home-phone-line" aria-hidden="true"><span class="home-phone-meta">${esc([archiveKind(plot), editedDate(at), left.text].filter(Boolean).join(" · "))}</span></span>
            </button>${check}${moreButtonHtml(name)}${archiveMenuHtml(plot)}
          </li>`;
}

export function archivePageHtml(plots: readonly LandingPlot[], view: ArchiveView): string {
  if (!plots.length) return `<section class="home-card home-ledger home-archive"><div class="home-ledger-list">${homeEmptyStateHtml({ glyph: "sClock", line: "Nothing in Archive", description: "Documents and projects you delete wait here. A project waits 30 days, a document until you delete it forever.", action: { label: "Go to documents", attr: 'data-home-view="documents"', glyph: "sDoc" }, pad: 96 })}</div></section>`;
  const shown = archiveMatches(plots, view);
  // Shut, or while selecting, the pane stays drawn at no width, so it glides both ways (Survey's useStaysForExit).
  const shut = view.selectMode || Boolean(view.previewClosed);
  const picked = shown.find((plot) => plot.path === view.picked) ?? shown[0];
  const left = picked ? archiveTimeLeft(picked, view.archivedAt[picked.path]) : null;
  const order = shown.map((plot) => plot.path);
  const sorter = (key: ArchiveView["sort"], label: string) => `<button type="button" class="home-col-sort" data-home-archive-col="${key}" aria-pressed="${view.sort === key}">${label}${view.sort === key ? `<span class="home-col-arrow" aria-hidden="true">${archiveDir(view) === "asc" ? "↑" : "↓"}</span>` : ""}</button>`;
  const head = `<div class="home-cols home-archive-grid" role="presentation"><span class="home-c-check">${view.selectMode ? checkBoxHtml({ state: headCheckState(order, view.selected), label: headCheckState(order, view.selected) === "true" ? "Select none" : "Select all items", attr: "data-home-archive-check-all" }) : ""}</span><span class="home-c-thumb"></span><span class="home-c-file">${sorter("name", "Name")}</span><span class="home-c-type"><span class="home-col-label">Type</span></span><span class="home-c-archived">${sorter("archived", "Archived")}</span><span class="home-c-days"><span class="home-col-label">Days remaining</span></span><span class="home-c-more"></span></div>`;
  const list = shown.length
    ? `<div class="home-ledger-grid is-medium${view.selectMode ? " is-selecting" : ""}">${head}<ul class="home-rows" aria-label="Archived items">${shown.map((plot) => archiveRowHtml(plot, view)).join("")}</ul></div>`
    : !view.query.trim() ? homeEmptyStateHtml({ glyph: "sFilter", line: "No archived items of this type", secondary: { label: "Show all types", attr: 'data-home-archive-type="all"' }, pad: 48 })
    : homeEmptyStateHtml({ glyph: "sSearch", line: "No archived items match your search", description: searchedFor(view.query), secondary: { label: "Clear search", attr: "data-home-archive-clear-search" }, pad: 48 });
  const pane = picked ? `
        <aside class="home-preview" data-home-preview aria-label="${esc(docName(picked))}"${shut ? " inert" : ""}>
          <div class="home-preview-head"><span class="home-section-label">Preview</span><button type="button" class="home-icon-btn" data-home-archive-preview-close aria-label="Close preview" data-tip="Close preview">${icon("sClose", 14)}</button></div>
          <h2 class="home-preview-title">${esc(docName(picked))}</h2>
          <p class="home-preview-meta">${esc([archiveKind(picked), picked.archivedProject ? "" : formatSize(picked.bytes), pagesText(picked.share?.sheets)].filter(Boolean).join(" · "))}</p>
          ${picked.archivedProject ? '<div class="home-preview-page is-note"><span class="home-preview-note">Its documents wait here with it. Restore it to see them.</span></div>' : picked.damage || (picked.remote && !picked.remote.available) ? `<div class="home-preview-page is-note"><span class="home-preview-note">${esc(picked.damage ? String(picked.damage) : `${FILE_PENDING}.`)}</span></div>` : picked.remote ? '<div class="home-preview-page is-note"><span class="home-preview-note">Restore it to see its Pages.</span></div>' : previewSlotHtml({ kind: "plot", path: picked.path, savedAt: picked.modifiedAt }, `${docName(picked)}, first floor plan`)}
          <dl class="home-facts"><div><dt>Archived</dt><dd class="num">${esc(editedDate(view.archivedAt[picked.path]) || "—")}</dd></div>${picked.archivedProject ? "" : `<div><dt>Last edited</dt><dd class="num">${esc(editedDate(picked.modifiedAt) || "—")}</dd></div>`}<div><dt>Time remaining</dt><dd${left?.soon ? ' class="home-c-days is-soon"' : ""}>${left?.text}</dd></div></dl>
          <div class="home-preview-actions"><button type="button" class="p-btn is-primary home-preview-open" data-home-restore="${esc(picked.path)}">Restore</button><button type="button" class="home-icon-btn home-preview-share home-archive-forever" data-delete-plot="${esc(picked.path)}" data-delete-plot-name="${esc(docName(picked))}" aria-label="Delete forever" data-tip="Delete forever">${icon("sTrash", 16)}</button></div>
        </aside>` : "";
  return `<section class="home-card home-ledger home-archive${pane ? " has-preview" : ""}${pane && shut ? " is-shut" : ""}"><div class="home-ledger-list">${list}</div>${pane}</section>`;
}

/** Archive's count row: Select (Done while selecting), then Restore and Delete forever, as Survey's. */
export function archiveToolsHtml(view: ArchiveView, total: number): string {
  const off = view.selected.size === 0;
  const all = total > 0 && view.selected.size === total;
  const select = `<button type="button" class="home-icon-btn home-count-btn home-select-btn${view.selectMode ? " is-active" : ""}" data-home-archive-select aria-pressed="${view.selectMode}" aria-label="${view.selectMode ? "Done" : "Select"}" data-tip="${view.selectMode ? "Done" : "Select"}"${total ? "" : " disabled"}>${icon(view.selectMode ? "sListDone" : "sListChecks", 16)}</button>`;
  const bar = view.selectMode ? `<span class="home-bulk-bar" role="toolbar" aria-label="Selected items">
    <button type="button" class="home-icon-btn home-count-btn is-word" data-home-archive-all aria-label="${all ? "Select none" : "Select all"}">${all ? "None" : "All"}</button>
    <button type="button" class="home-icon-btn home-count-btn" data-home-archive-restore-selected aria-label="Restore" data-tip="Restore"${off ? " disabled" : ""}>${icon("sRestore", 16)}</button>
    <button type="button" class="home-icon-btn home-count-btn is-danger" data-home-archive-forever-selected aria-label="Delete forever" data-tip="Delete forever"${off ? " disabled" : ""}>${icon("sTrash", 16)}</button>
  </span>` : "";
  return `<span class="home-count-tools">${select}${bar}</span>`;
}

/**
 * Archive's menu, before the search: which types show (Survey's "All types"),
 * and on a phone, which has no column heads, Sort by too.
 */
export function archiveSortHtml(view: Pick<ArchiveView, "sort" | "type">): string {
  const row = (on: boolean, attr: string, label: string, phone = false) => `<button type="button" role="menuitemradio" aria-checked="${on}" class="home-menu-item home-view-item${phone ? " home-phone-only" : ""}" ${attr}><span class="home-view-check">${on ? icon("sCheck", 12) : ""}</span><span>${label}</span></button>`;
  const type = view.type ?? "all";
  return `<span class="home-menu-anchor home-archive-sort"><button type="button" class="p-btn" data-home-menu aria-haspopup="menu" aria-expanded="false">${icon("sFilter", 11)}<span>${type === "all" ? "All types" : ARCHIVE_TYPES.find(([key]) => key === type)![1]}</span></button><div class="home-menu" role="menu" aria-label="Show" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span><div class="home-menu-heading">Show</div>${ARCHIVE_TYPES.map(([key, label]) => row(type === key, `data-home-archive-type="${key}"`, label)).join("")}<div class="home-menu-heading home-phone-only">Sort by</div>${row(view.sort === "archived", 'data-home-archive-sort="archived"', "Archived", true)}${row(view.sort === "name", 'data-home-archive-sort="name"', "Name", true)}</div></span>`;
}
