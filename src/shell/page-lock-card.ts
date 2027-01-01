import type { PlotDocument } from "../document/model.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { canLock, isLocked, lockedSourceOf } from "../document/recipes/page-state.ts";
import { pageOutOfDate } from "../document/recipes/out-of-date.ts";
import { canDetach } from "../document/recipes/detach.ts";
import { duplicateGeneratedPage } from "../sheet/sheet-menu.ts";
import { markDiff, pageChanges } from "../document/recipes/compare.ts";
import { isComparing, setComparing } from "../sheet/page-state-view.ts";
import { panelAction, ppKit } from "./selection-panel.ts";
import { repaintApp } from "./contracts.ts";
import { icon } from "./icons.ts";

/**
 * The page's state on the "Made by Plot" card (slice 13, page-states.md):
 * Lock keeps the page as it is while the job changes; a locked page says when
 * it was locked, and when the job has moved on, "Out of date" with Update and
 * Compare. Detach turns the page into Shapes, one way.
 */

const esc = (value: string): string => ppKit.esc(value);

function dayOf(at: string): string {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function btn(attr: string, label: string, tip: string, off: string, extra = ""): string {
  return `<button type="button" class="pp-btn" ${attr} title="${esc(tip)}" ${extra} ${off}>${label}</button>`;
}

function compareNote(document: PlotDocument, sheet: Sheet): string {
  if (!isComparing(sheet.id)) return "";
  const changes = pageChanges(document, sheet);
  const counted = changes.length > 0 ? ` ${changes.length === 1 ? "1 cloud marks" : `${changes.length} clouds mark`} what changed.` : "";
  const gone = markDiff(document, sheet).gone.length > 0 || changes.some((change) => change.kind === "gone") ? " Red and struck through is gone." : "";
  return `<p class="pp-note pc-compare-note" data-pc-compare-note>You see Plot's drawing now. Red is new since you locked it.${gone}${counted} Turn off Compare to see the page as it prints.</p>`;
}

/** The state block for a page Plot draws; empty for his own Sheets. */
export function lockCardHtml(document: PlotDocument, sheet: Sheet): string {
  if (!canLock(sheet)) return "";
  const off = ppKit.canEdit() ? "" : "disabled";
  const id = esc(sheet.id);
  const detach = canDetach(sheet) ? btn(`data-pc-detach="${id}"`, "Detach", "Turn this page into Annotations you can move. Plot stops drawing it.", off) : "";
  // Visio's page Duplicate: a copy in Shapes beside it, while this page stays live (sheet-menu.ts).
  const duplicate = canDetach(sheet) ? btn(`data-pc-duplicate="${id}"`, `${icon("duplicate", 14)}Duplicate`, "Copy this page as Annotations you can move, onto a new Page after it. This page stays live.", off) : "";
  if (!isLocked(sheet)) {
    const lock = btn(`data-pc-lock="${id}"`, `${icon("lock", 14)}Lock`, "Keep this page as it is now, while the job changes", off);
    return `<div class="pc-state" data-pc-state="live"><p class="pp-note">Live. Plot draws this page from the job. Lock keeps it as it is now.</p><div class="pp-actions">${lock}${duplicate}${detach}</div></div>`;
  }
  const lock = sheet.generated!.lock!;
  const when = [dayOf(lock.at) && `on ${dayOf(lock.at)}`, lock.revision && `for Revision ${lock.revision}`].filter(Boolean).join(" ");
  if (!lockedSourceOf(document, sheet)) {
    const unlock = btn(`data-pc-update="${id}"`, "Unlock", "Plot draws this page from the job again", off);
    return `<div class="pc-state" data-pc-state="locked"><p class="pp-note">Locked${when ? ` ${esc(when)}` : ""}, but Plot can't find what it was locked to, so it shows the job now.</p><div class="pp-actions">${unlock}</div></div>`;
  }
  const stale = pageOutOfDate(document, sheet);
  const head = `<p class="pp-note pc-locked">${icon("lock", 12)} Locked${when ? ` ${esc(when)}` : ""}. It prints as it was then.</p>`;
  if (!stale) {
    const unlock = btn(`data-pc-update="${id}"`, "Unlock", "Plot draws this page from the job again", off);
    return `<div class="pc-state" data-pc-state="locked">${head}<p class="pp-note">The job has not changed this page since.</p><div class="pp-actions">${unlock}${duplicate}${detach}</div></div>`;
  }
  const on = isComparing(sheet.id);
  const update = btn(`data-pc-update="${id}"`, "Update", "Take Plot's drawing now. Your changes on the page stay.", off);
  const compare = btn(`data-pc-compare="${id}"`, on ? "Stop comparing" : "Compare", "Show what changed since you locked it", "", `aria-pressed="${on}"`);
  const warn = `<p class="pp-note pc-stale" data-pc-stale>Out of date. The job changed since you locked ${esc(drawingNumber(sheet.id))}.</p>`;
  return `<div class="pc-state is-stale" data-pc-state="stale">${head}${warn}${compareNote(document, sheet)}<div class="pp-actions">${update}${compare}${detach}</div></div>`;
}

/** Once: the block's buttons, delegated so a repaint never drops them. */
export function installLockCard(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof window === "undefined" || marks.__plotLockCard) return;
  marks.__plotLockCard = true;
  window.document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest<HTMLButtonElement>("[data-pc-lock], [data-pc-update], [data-pc-compare], [data-pc-detach], [data-pc-duplicate]");
    if (!button || button.disabled) return;
    const run = panelAction.peek();
    const { pcLock, pcUpdate, pcCompare, pcDetach, pcDuplicate } = button.dataset;
    if (pcDuplicate) {
      duplicateGeneratedPage(pcDuplicate);
      return;
    }
    if (pcLock) run?.({ type: "lockPages", sheetIds: [pcLock] }, `Locked ${drawingNumber(pcLock)}. It keeps this drawing while the job changes.`);
    else if (pcUpdate) {
      setComparing(pcUpdate, false);
      run?.({ type: "updatePages", sheetIds: [pcUpdate] }, `${drawingNumber(pcUpdate)} shows the job now`);
    } else if (pcCompare) {
      setComparing(pcCompare, button.getAttribute("aria-pressed") !== "true");
      repaintApp.peek()?.();
    } else if (pcDetach) {
      setComparing(pcDetach, false);
      run?.({ type: "detachPage", sheetId: pcDetach }, `${drawingNumber(pcDetach)} is your own Page now. Undo brings Plot's page back.`);
    }
  });
}
