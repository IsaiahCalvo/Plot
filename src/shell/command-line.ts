import { chromeState, setChromeState, openLeftPanel } from "./chrome-state.ts";
import { icon } from "./icons.ts";
import { commandById, exactShortName, runCommand, searchCommands, type Command } from "./command-registry.ts";
import { activeTool, paintsSoFar, repaintApp } from "./contracts.ts";
import { recentCommandIds, rememberCommand, RECENT_SHOWN, stepRecent } from "./command-history.ts";
import { searchAll, searchHost, type SearchHit } from "../sheet/block-search.ts";
import { armSymbol } from "../sheet/library-place.ts";

/**
 * Rayon's command line swaps the dock for a 578-wide card. Isaiah asked for
 * less (2026-10-06): the dock stays, and search is one row as wide as the dock,
 * joined to its top edge. Actions / Blocks on the left, the field after it, at
 * most five matches floating above. Up and Down move the highlight; Enter
 * runs it; Esc closes the row. Empty, it lists Recent: the last few actions
 * he ran, which Up and Down step through. Space runs only an exact short name ("L",
 * "RO", "DIM"), as in AutoCAD; otherwise it types a space, so two-word
 * actions ("move plan", "cable schedule") can be typed.
 *
 * It re-renders its own rows as he types, never the whole app, so the caret
 * and the focus stay where they are.
 */

type Tab = "actions" | "blocks";
let tab: Tab = "actions";

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Rayon's Blocks tab: the Stencil's Blocks and the Libraries, one search, five rows. */
function blockHits(query: string): SearchHit[] {
  const document = searchHost.document;
  return document ? searchAll({ document, query, shownName: searchHost.shownName, limit: 5 }) : [];
}

function blockRowsHtml(query: string, active: number): string {
  const hits = blockHits(query);
  if (hits.length === 0) {
    // The hint lives in the field's placeholder; nothing floats over an empty strip.
    return query.trim() ? `<p class="cl-empty">No Block or library symbol by that name</p>` : "";
  }
  return hits
    .map((hit, index) => {
      const on = index === Math.min(active, hits.length - 1);
      return `<button type="button" class="cl-row" role="option" data-block-hit="${hit.kind}:${escapeHtml(hit.id)}" aria-selected="${on}">${icon("block")}<span class="cl-label">${escapeHtml(hit.name)}</span>${on ? `<span class="cl-enter" aria-hidden="true">${icon("enter", 14)}</span>` : ""}<kbd>${escapeHtml(hit.detail)}</kbd></button>`;
    })
    .join("");
}

/** Arm a Block (it drops the next tag on each click) or a library symbol. */
function armHit(value: string): void {
  const [kind, id] = value.split(/:(.*)/s);
  closeCommandLine();
  if (!id) return;
  if (kind === "block") {
    armSymbol(null);
    searchHost.pickBlock?.(id);
  } else {
    armSymbol(id);
  }
}

function commandRowHtml(command: Command, on: boolean): string {
  const off = command.enabled && !command.enabled();
  return `<button type="button" class="cl-row" role="option" data-command-id="${escapeHtml(command.id)}" aria-selected="${on}" ${off ? `aria-disabled="true"` : ""}>${icon(command.icon)}<span class="cl-label">${escapeHtml(command.label)}</span>${on ? `<span class="cl-enter" aria-hidden="true">${icon("enter", 14)}</span>` : ""}${command.key ? `<kbd>${escapeHtml(command.key)}</kbd>` : ""}</button>`;
}

/** The last few actions he ran, newest first; ids for actions Plot no longer has drop out. */
function recentCommands(): Command[] {
  const found: Command[] = [];
  for (const id of recentCommandIds()) {
    const command = commandById(id);
    if (command) found.push(command);
    if (found.length === RECENT_SHOWN) break;
  }
  return found;
}

/**
 * An empty field lists Recent, newest at the bottom beside the field, as
 * AutoCAD's history sits over its prompt: Up climbs to older ones, Down comes
 * back, Enter runs the one lit. `active` counts from the newest.
 */
function recentRowsHtml(active: number): string {
  const recent = recentCommands();
  if (recent.length === 0) return "";
  const on = Math.min(active, recent.length - 1);
  const rows = recent.map((command, index) => commandRowHtml(command, index === on)).reverse();
  return `<p class="menu-group cl-group" role="presentation">Recent</p>${rows.join("")}`;
}

function rowsHtml(query: string, active: number): string {
  if (tab === "blocks") {
    return blockRowsHtml(query, active);
  }
  if (!query.trim()) return recentRowsHtml(active);
  const hits = searchCommands(query);
  if (hits.length === 0) {
    return `<p class="cl-empty">No action by that name</p>`;
  }
  return hits.map((command, index) => commandRowHtml(command, index === Math.min(active, hits.length - 1))).join("");
}

export function renderCommandLineHtml(): string {
  const line = chromeState().commandLine;
  // The hint is the field's placeholder (Isaiah, 2026-10-06), so it goes away
  // as he types and there is no second line above the strip.
  const hint = tab === "blocks" ? "Type a Block: camera, PTZ, REX, desk" : "Type an action: line, issue, trim, fit";
  // One row on the dock's top edge (Isaiah, 2026-10-06): the switch, then the
  // field. The matches float above it and grow upward.
  return `<div class="command-line" data-command-line role="dialog" aria-label="Command line">
      <div class="cl-list" role="listbox" data-cl-list>${rowsHtml(line.query, line.active)}</div>
      <div class="cl-tabs" role="tablist">
        <button type="button" class="cl-tab" role="tab" data-cl-tab="actions" aria-selected="${tab === "actions"}">Actions</button>
        <button type="button" class="cl-tab" role="tab" data-cl-tab="blocks" aria-selected="${tab === "blocks"}">Blocks</button>
      </div>
      <input class="cl-input" data-command-input value="${escapeHtml(line.query)}" autocomplete="off" spellcheck="false" aria-label="${hint}" placeholder="${hint}" />
      <button type="button" class="cl-clear" data-command-clear aria-label="Close search" data-tip="Close search">${icon("x", 14)}</button>
    </div>`;
}

let repaint: () => void = () => {};

/* --- grow and shrink (Isaiah, 2026-10-06) ---------------------------------
   The strip grows up out of the dock's top edge and shrinks back into it.
   The whole app repaints on open and on close, so `applyChromeState` calls
   `animateCommandLine` after each paint: the first paint with the strip open
   plays the grow; the first paint with it closed puts a copy of the old strip
   (no matches, not focusable, no data hooks) back on the dock and shrinks it. */

let shownOpen = false;
let stripHtml: string | null = null;
let lastQuery = "";
const GROW_MS = 160;

function calmMotion(frame: HTMLElement): boolean {
  if (frame.classList.contains("is-phone")) return true;
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Run `done` once the grow ends, or a beat later if no animation fires. */
export function afterGrow(node: HTMLElement, done: () => void): void {
  let ran = false;
  const finish = (): void => {
    if (ran) return;
    ran = true;
    done();
  };
  node.addEventListener("animationend", (event) => {
    if (event.target === node) finish();
  });
  window.setTimeout(finish, GROW_MS + 80);
}

export function animateCommandLine(frame: HTMLElement): void {
  const open = chromeState().commandLine.open;
  const strip = frame.querySelector<HTMLElement>("[data-command-line]");
  const calm = calmMotion(frame);
  if (open) {
    if (!strip) return;
    const host = strip.parentElement;
    if (!shownOpen && !calm && host?.classList.contains("dock-search-host")) {
      host.classList.add("is-opening");
      afterGrow(strip, () => host.classList.remove("is-opening"));
    }
    shownOpen = true;
    stripHtml = strip.outerHTML;
    lastQuery = chromeState().commandLine.query;
    return;
  }
  const was = shownOpen ? stripHtml : null;
  shownOpen = false;
  stripHtml = null;
  if (!was || calm || strip) return;
  const dock = frame.querySelector<HTMLElement>('[data-dock-slot][data-slot-shows="dock"] > [data-dock]');
  if (!dock) return;
  const holder = document.createElement("div");
  holder.innerHTML = was;
  const ghost = holder.firstElementChild as HTMLElement | null;
  if (!ghost) return;
  ghost.querySelector(".cl-list")?.remove();
  ghost.removeAttribute("data-command-line");
  ghost.removeAttribute("role");
  ghost.setAttribute("aria-hidden", "true");
  ghost.setAttribute("inert", "");
  const field = ghost.querySelector<HTMLInputElement>("input");
  field?.removeAttribute("data-command-input");
  const host = document.createElement("div");
  host.className = "dock-search-host is-closing";
  dock.before(host);
  host.append(ghost, dock);
  if (field) field.value = lastQuery;
  afterGrow(ghost, () => {
    if (host.isConnected) {
      host.before(dock);
      host.remove();
    }
  });
}

/** `bind-chrome` hands in its `applyChromeState`, so opening swaps the slot. */
export function setCommandLineRepaint(fn: () => void): void {
  repaint = fn;
}

export function openCommandLine(seed = ""): void {
  tab = "actions";
  setChromeState({ commandLine: { open: true, query: seed, active: 0 }, flyout: null });
  repaint();
}

export function closeCommandLine(): void {
  setChromeState({ commandLine: { open: false, query: "", active: 0 } });
  repaint();
}

function refreshRows(root: ParentNode = document): void {
  const list = root.querySelector<HTMLElement>("[data-cl-list]");
  const line = chromeState().commandLine;
  if (list) {
    list.innerHTML = rowsHtml(line.query, line.active);
  }
}

function runActive(): void {
  const line = chromeState().commandLine;
  if (tab === "blocks") {
    const hits = blockHits(line.query);
    const hit = hits[Math.min(line.active, hits.length - 1)];
    if (hit) armHit(`${hit.kind}:${hit.id}`);
    return;
  }
  const hits = line.query.trim() ? searchCommands(line.query) : recentCommands();
  const command = hits[Math.min(line.active, hits.length - 1)];
  if (command) {
    runPicked(command);
  }
}

function runPicked(command: Command): void {
  const painted = paintsSoFar.peek()?.();
  if (!runCommand(command)) {
    return;
  }
  // Most commands paint the app themselves, with the strip already shut: a
  // second paint was 15 ms more on each Enter (2026-10-22). One that did not
  // paint may have changed the job, not just the dock, so the whole app paints.
  if (painted !== undefined && paintsSoFar.peek()?.() !== painted) return;
  const app = repaintApp.peek();
  if (app) app();
  else repaint();
}

/** Focus the input after a paint that rebuilt it, caret at the end. */
export function focusCommandLine(root: ParentNode = document): void {
  const input = root.querySelector<HTMLInputElement>("[data-command-input]");
  if (input && document.activeElement !== input) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
}

function onInput(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || !field.matches("[data-command-input]")) {
    return;
  }
  setChromeState({ commandLine: { open: true, query: field.value, active: 0 } });
  lastQuery = field.value;
  refreshRows();
}

function onKey(event: KeyboardEvent): void {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || !field.matches("[data-command-input]")) {
    return;
  }
  const line = chromeState().commandLine;
  const recent = tab === "actions" && !line.query.trim();
  const count = tab === "blocks" ? blockHits(line.query).length : recent ? recentCommands().length : searchCommands(line.query).length;
  if (recent && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
    event.preventDefault();
    setChromeState({ commandLine: { ...line, active: stepRecent(line.active, event.key, count) } });
    refreshRows();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const active = count === 0 ? 0 : (line.active + step + count) % count;
    setChromeState({ commandLine: { ...line, active } });
    refreshRows();
  } else if (event.key === "Enter") {
    event.preventDefault();
    event.stopPropagation();
    runActive();
  } else if (event.key === " " && tab === "actions" && line.active === 0 && field.selectionStart === field.value.length && exactShortName(line.query)) {
    // Space after a short name runs it ("L" then Space is Line); any other Space types.
    event.preventDefault();
    event.stopPropagation();
    const command = exactShortName(line.query);
    if (command) runPicked(command);
  } else if (event.key === "Tab") {
    event.preventDefault();
    tab = tab === "actions" ? "blocks" : "actions";
    repaint();
  } else if (event.key === "Escape" || (event.key === "Backspace" && field.value === "")) {
    event.preventDefault();
    event.stopPropagation();
    closeCommandLine();
  }
  event.stopPropagation();
}

function onPointerDown(event: PointerEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from) return;
  if (from.closest("[data-command-line]")) {
    event.stopPropagation();
  }
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from) return;
  const blockRow = from.closest<HTMLElement>("[data-block-hit]");
  if (blockRow) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    armHit(blockRow.dataset.blockHit ?? "");
    return;
  }
  const row = from.closest<HTMLElement>("[data-command-id]");
  if (row) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const command = commandById(row.dataset.commandId ?? "");
    if (command) runPicked(command);
    return;
  }
  const tabButton = from.closest<HTMLElement>("[data-cl-tab]");
  if (tabButton) {
    event.preventDefault();
    event.stopPropagation();
    tab = tabButton.dataset.clTab === "blocks" ? "blocks" : "actions";
    repaint();
    return;
  }
  if (from.closest("[data-command-clear]")) {
    event.preventDefault();
    event.stopPropagation();
    closeCommandLine();
    return;
  }
  if (from.closest("[data-open-command-line]")) {
    event.preventDefault();
    event.stopPropagation();
    // The search button opens the strip and, pressed again, closes it.
    if (chromeState().commandLine.open) closeCommandLine();
    else openCommandLine();
    return;
  }
}

function onOutsideClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from) return;
  // A press anywhere else puts the dock back, as Rayon does.
  if (chromeState().commandLine.open && !from.closest("[data-command-line]") && !from.closest("[data-open-command-line]")) {
    closeCommandLine();
  }
}

export function bindCommandLine(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotCommandLine) return;
  marks.__plotCommandLine = true;
  document.addEventListener("input", onInput);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("click", onClick, true);
  document.addEventListener("click", onOutsideClick);
  // Every tool he arms, however he armed it, is the one Space brings back.
  activeTool.onChange((tool) => {
    if (tool === "select") return;
    setChromeState({ lastCommand: `tool:${tool}` });
    rememberCommand(`tool:${tool}`);
  });
}
