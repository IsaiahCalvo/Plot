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

/** "Sep 29, 4:03 AM", or the time alone for today. */
export function savedWhen(iso: string | undefined, now = new Date()): string {
  const at = iso ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return at.toDateString() === now.toDateString() ? time : `${at.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${time}`;
}

/** "Dec 7, 2026, 3:50 AM": the pane's full date. */
function savedLong(iso: string | undefined): string {
  const at = iso ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return "Not saved yet";
  return at.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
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

/** One Document row: its page picture, name, Project, when it was saved, and its ⋯ menu. */
export function docRowHtml(plot: LandingPlot, input: DocRowInput): string {
  const name = docName(plot);
  const damaged = Boolean(plot.damage);
  const shared = input.suite && !damaged ? input.suite.sharedIn(plot) : "";
  // A folder named as its Project says nothing new: at phone width the Saved time takes its line.
  const sameFolder = !plot.projectLabel && (plot.jobFolder ?? "").toLowerCase() === name.toLowerCase();
  const badge = damaged
    ? `<span class="ip-badge is-error">Damaged</span>`
    : input.current
      ? `<span class="ip-badge">Open</span>`
      : shared && shared !== plot.projectLabel
        ? `<span class="ip-badge is-shared">${icon("users", 12)}${esc(shared)}</span>`
        : "";
  const label = damaged ? `${name}. ${String(plot.damage)}` : name;
  return `
          <li class="home-row${input.picked ? " is-picked" : ""}" data-home-doc="${esc(plot.path)}">
            <button type="button" class="home-row-main${damaged ? " is-damaged" : ""}" data-home-pick="${esc(plot.path)}" aria-pressed="${input.picked}" aria-label="${esc(label)}">
              ${damaged || !plot.path ? rowIconThumbHtml(damaged ? "warn" : "file") : rowThumbHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt })}
              <span class="landing-row-name"><span class="landing-row-title">${esc(name)}</span>${badge}</span>
              <span class="landing-row-job${sameFolder ? " is-same" : ""}">${esc(plot.projectLabel ?? plot.jobFolder ?? "")}</span>
              <span class="landing-row-when num">${esc(savedWhen(plot.modifiedAt))}</span>
            </button>${moreButtonHtml(name)}${docMenuHtml(plot, input)}
          </li>`;
}

/** The Preview pane for a picked Document (Survey's: label, name, page, facts, Open). */
export function docPreviewHtml(plot: LandingPlot, input: Pick<DocRowInput, "suite" | "canDelete">): string {
  const name = docName(plot);
  const project = plot.projectLabel ?? "";
  const folder = plot.jobFolder && plot.jobFolder.toLowerCase() !== name.toLowerCase() ? plot.jobFolder : "";
  const shared = input.suite && !plot.damage ? input.suite.sharedIn(plot) : "";
  const pages = plot.share?.sheets;
  const meta = [project, pages ? `${pages} ${pages === 1 ? "page" : "pages"}` : ""].filter(Boolean).join(" · ");
  const picture = plot.damage
    ? `<div class="home-preview-page is-note"><span class="home-preview-note">${esc(String(plot.damage))}</span></div>`
    : plot.remote
      ? `<div class="home-preview-page is-note"><span class="home-preview-note">Copy it to this device to see its pages.</span></div>`
      : previewSlotHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt }, `${name}, first floor plan`);
  const facts = [
    project ? ["Project", project] : null,
    folder ? ["Job folder", folder] : null,
    ["Last saved", savedLong(plot.modifiedAt)],
    shared ? ["Shared in", shared] : null,
    plot.share?.devices ? ["Devices", String(plot.share.devices)] : null,
  ].filter((row): row is [string, string] => Boolean(row));
  return `
        <aside class="home-preview" data-home-preview aria-label="${esc(name)}">
          <div class="home-preview-head">
            <span class="home-section-label">Preview</span>
            <button type="button" class="home-icon-btn" data-home-preview-close aria-label="Close preview">${icon("x", 14)}</button>
          </div>
          <h2 class="home-preview-title">${esc(name)}</h2>
          ${meta ? `<p class="home-preview-meta">${esc(meta)}</p>` : ""}
          ${picture}
          <dl class="home-facts">${facts.map(([term, value]) => `<div><dt>${esc(term)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>
          <div class="home-preview-actions">
            ${plot.remote ? "" : `<button type="button" class="p-btn is-primary" data-home-open-picked="${esc(plot.path)}">Open</button>`}
            ${plot.remote || (plot.damage && !input.canDelete) ? "" : `<span class="home-menu-anchor">${moreButtonHtml(name)}${docMenuHtml(plot, input, false)}</span>`}
          </div>
          <p class="home-preview-hint">Double-click a row to open it</p>
        </aside>`;
}
