import { chromeState, setChromeState, openLeftPanel } from "./chrome-state.ts";
import { icon } from "./icons.ts";
import { commandById, runCommand, searchCommands, type Command } from "./command-registry.ts";
import { activeTool } from "./contracts.ts";
import { searchAll, searchHost, type SearchHit } from "../sheet/block-search.ts";
import { armSymbol } from "../sheet/library-place.ts";

/**
 * Rayon's command line swaps the dock for a 578-wide card. Isaiah asked for
 * less (2026-10-06): the dock stays, and search is one row as wide as the dock,
 * joined to its top edge. Actions / Blocks on the left, the field after it, at
 * most five matches floating above. Up and Down move the highlight; Enter or
 * Space runs it; Esc closes the row.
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
    return `<p class="cl-empty">${query.trim() ? "No Block or library symbol by that name" : "Type a Block: camera, PTZ, REX, access point, desk…"}</p>`;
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

function rowsHtml(query: string, active: number): string {
  if (tab === "blocks") {
    return blockRowsHtml(query, active);
  }
  const hits = searchCommands(query);
  if (hits.length === 0) {
    return `<p class="cl-empty">${query ? "No action by that name" : "Type an action: line, issue, trim, fit…"}</p>`;
  }
  return hits
    .map((command, index) => {
      const off = command.enabled && !command.enabled();
      const on = index === Math.min(active, hits.length - 1);
      return `<button type="button" class="cl-row" role="option" data-command-id="${escapeHtml(command.id)}" aria-selected="${on}" ${off ? `aria-disabled="true"` : ""}>${icon(command.icon)}<span class="cl-label">${escapeHtml(command.label)}</span>${on ? `<span class="cl-enter" aria-hidden="true">${icon("enter", 14)}</span>` : ""}${command.key ? `<kbd>${escapeHtml(command.key)}</kbd>` : ""}</button>`;
    })
    .join("");
}

export function renderCommandLineHtml(): string {
  const line = chromeState().commandLine;
  const hint = tab === "blocks" ? "Search Blocks and Libraries" : "Type an action";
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
  const hits = searchCommands(line.query);
  const command = hits[Math.min(line.active, hits.length - 1)];
  if (command) {
    runPicked(command);
  }
}

function runPicked(command: Command): void {
  if (!runCommand(command)) {
    return;
  }
  repaint();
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
  refreshRows();
}

function onKey(event: KeyboardEvent): void {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || !field.matches("[data-command-input]")) {
    return;
  }
  const line = chromeState().commandLine;
  const count = tab === "blocks" ? blockHits(line.query).length : searchCommands(line.query).length;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const active = count === 0 ? 0 : (line.active + step + count) % count;
    setChromeState({ commandLine: { ...line, active } });
    refreshRows();
  } else if (event.key === "Enter" || (event.key === " " && line.query.trim() !== "")) {
    event.preventDefault();
    event.stopPropagation();
    runActive();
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

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from) return;
  const blockRow = from.closest<HTMLElement>("[data-block-hit]");
  if (blockRow) {
    armHit(blockRow.dataset.blockHit ?? "");
    return;
  }
  const row = from.closest<HTMLElement>("[data-command-id]");
  if (row) {
    const command = commandById(row.dataset.commandId ?? "");
    if (command) runPicked(command);
    return;
  }
  const tabButton = from.closest<HTMLElement>("[data-cl-tab]");
  if (tabButton) {
    tab = tabButton.dataset.clTab === "blocks" ? "blocks" : "actions";
    repaint();
    return;
  }
  if (from.closest("[data-command-clear]")) {
    closeCommandLine();
    return;
  }
  if (from.closest("[data-open-command-line]")) {
    // The search button opens the strip and, pressed again, closes it.
    if (chromeState().commandLine.open) closeCommandLine();
    else openCommandLine();
    return;
  }
  // A press anywhere else puts the dock back, as Rayon does.
  if (chromeState().commandLine.open && !from.closest("[data-command-line]")) {
    closeCommandLine();
  }
}

export function bindCommandLine(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotCommandLine) return;
  marks.__plotCommandLine = true;
  document.addEventListener("input", onInput);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("click", onClick);
  // Every tool he arms, however he armed it, is the one Space brings back.
  activeTool.onChange((tool) => {
    if (tool !== "select") setChromeState({ lastCommand: `tool:${tool}` });
  });
}
