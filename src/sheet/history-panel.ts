import type { HistoryEntry } from "../document/history.ts";
import { historyFacts } from "../shell/contracts.ts";
import type { PlotDocument } from "../document/model.ts";
import { bindActivityFeed, renderActivityHtml, view } from "./activity-feed.ts";
import { icon } from "../shell/icons.ts";
import { tipAttrs } from "../shell/tooltip.ts";
import { createSlot } from "../shell/store.ts";
import { keyText } from "../shell/keymap.ts";
import { watchKeptSheets } from "../shell/kept-toast.ts";
import { keepKeysOn } from "../shell/keep-keys.ts";

/**
 * The steps he can undo, Photoshop's History and Bluebeam's undo list: every
 * step he can take back, by name and time, oldest first. The current step is
 * marked; the steps he undid stay below it, grayed, until he does something
 * new. Clicking a row goes to that step in one move (and saves once);
 * clicking a grayed row goes forward to it. Undo and Redo sit in the head.
 */

/** `main.ts` provides this: go `offset` steps back (negative) or forward. */
export const historyJump = createSlot<(offset: number) => void>("historyJump");

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** One formatter: `toLocaleTimeString` builds a new one per call, 0.1 ms each (sweep 7: 330 ms on a detached Cable Schedule). */
let clock: Intl.DateTimeFormat | null = null;

export function clockTime(at: number | null): string {
  if (at === null) return "";
  clock ??= new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" });
  return clock.format(at);
}

export function historyHeadHtml(): string {
  const facts = historyFacts.peek();
  const undo = facts?.canUndo() ?? false;
  const redo = facts?.canRedo() ?? false;
  const undoWhy = undo ? `Undo ${facts?.undoLabel() ?? ""}` : "Nothing to undo";
  const redoWhy = redo ? `Redo ${facts?.redoLabel() ?? ""}` : "Nothing to redo";
  const search = view.tab === "changes" ? `<button type="button" class="icon-btn" data-dh-search-open aria-pressed="${view.searching}" ${tipAttrs(view.searching ? "Close search" : "Search history")}>${icon("search")}</button>` : "";
  return `${search}<button type="button" class="icon-btn" data-history="undo" ${undo ? "" : "disabled"} ${tipAttrs(undoWhy, keyText("undo"))}>${icon("undo", 14)}</button>
    <button type="button" class="icon-btn" data-history="redo" ${redo ? "" : "disabled"} ${tipAttrs(redoWhy, keyText("redo"))}>${icon("redo", 14)}</button>`;
}

/** The panel: Survey's feed of who changed what, and the steps he can undo as a tab beside it. */
export function renderHistoryPanelHtml(document: PlotDocument): string {
  const tab = (id: typeof view.tab, label: string): string => `<button type="button" class="seg-item" data-dh-tab="${id}" aria-pressed="${view.tab === id}">${label}</button>`;
  return `<div class="dh" data-dh><div class="seg pp-seg dh-tabs" role="group" aria-label="Show">${tab("changes", "Changes")}${tab("steps", "Undo steps")}</div>${view.tab === "changes" ? renderActivityHtml(document) : renderHistoryListHtml()}</div>`;
}

export function renderHistoryListHtml(entries: readonly HistoryEntry[] = historyFacts.peek()?.timeline() ?? []): string {
  if (entries.length === 0) {
    return `<p class="hl-empty">Open a Document to see its steps.</p>`;
  }
  const rows = entries
    .map((entry, index) => {
      const state = entry.offset === 0 ? "current" : entry.offset > 0 ? "undone" : "done";
      const label = index === 0 && entry.offset <= 0 && entry.label === "Open" ? "Opened" : entry.label;
      const why = entry.offset === 0 ? "Where you are now" : entry.offset < 0 ? `Go back ${-entry.offset} step${entry.offset === -1 ? "" : "s"}` : `Redo ${entry.offset} step${entry.offset === 1 ? "" : "s"}`;
      return `<li><button type="button" class="hl-row is-${state}" data-history-step="${entry.offset}" aria-current="${entry.offset === 0 ? "step" : "false"}" title="${esc(why)}">
        <span class="hl-dot" aria-hidden="true"></span>
        <span class="hl-label">${esc(label)}</span>
        <span class="hl-time num">${esc(clockTime(entry.at))}</span>
      </button></li>`;
    })
    .join("");
  const past = entries.filter((entry) => entry.offset < 0).length;
  const future = entries.filter((entry) => entry.offset > 0).length;
  const count = `${past} step${past === 1 ? "" : "s"} to undo${future ? `, ${future} to redo` : ""}`;
  return `<div class="hl" data-history-list><p class="hl-count">${count}</p><ol class="hl-steps">${rows}</ol></div>`;
}

let bound = false;

export function bindHistoryPanel(): void {
  if (bound) return;
  bound = true;
  // A step that keeps a page Plot no longer draws says so in a toast (generated-keep.ts).
  watchKeptSheets();
  bindActivityFeed();
  // A step's name cut short shows whole on hover; one that fits keeps the row's tip (UI audit 36, as round 35's
  // Layer names). Capture, so the tip is set before the tooltip's own listener reads it.
  document.addEventListener("pointerover", (event) => {
    const label = event.target instanceof Element ? event.target.closest<HTMLElement>(".hl-label") : null;
    if (!label) return;
    if (label.scrollWidth > label.clientWidth + 1) label.dataset.tip = label.textContent ?? "";
    else delete label.dataset.tip;
  }, true);
  document.addEventListener("click", (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-history-step]") : null;
    if (!row) return;
    const offset = Number(row.dataset.historyStep);
    if (Number.isFinite(offset) && offset !== 0) historyJump.peek()?.(offset);
    // Pressed with Enter: the keys stay in the list, on the step he is now at, so the arrows go on to
    // another step. They fell to the plan, where the next arrow nudged the pick and wiped every step
    // he could still redo (keys-only walk, fault 57).
    if (event.detail === 0) keepKeysOn("[data-left-panel-host] .hl-row[aria-current='step']");
  });
}

/** After a repaint, keep the current step in view, as Photoshop's list does. */
export function revealCurrentStep(): void {
  const current = document.querySelector<HTMLElement>(".hl-row[aria-current='step']");
  const list = current?.closest<HTMLElement>(".pane-body");
  if (!current || !list || list.closest("[hidden]")) return;
  const box = current.getBoundingClientRect();
  const view = list.getBoundingClientRect();
  if (box.bottom > view.bottom || box.top < view.top) current.scrollIntoView({ block: "nearest" });
}
