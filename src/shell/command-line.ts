import { chromeState, setChromeState, openLeftPanel } from "./chrome-state.ts";
import { icon } from "./icons.ts";
import { commandById, runCommand, searchCommands, type Command } from "./command-registry.ts";
import { activeTool } from "./contracts.ts";

/**
 * Rayon's command line, measured: it sits in the dock slot (no modal), 578
 * wide, radius 12, padding 5. Tabs Actions / Blocks on top, at most five
 * matches, then the input row. Up and Down move the highlight; Enter or Space
 * runs it; Esc puts the dock back.
 *
 * It re-renders its own rows as he types, never the whole app, so the caret
 * and the focus stay where they are.
 */

type Tab = "actions" | "blocks";
let tab: Tab = "actions";

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function rowsHtml(query: string, active: number): string {
  if (tab === "blocks") {
    return `<p class="cl-empty">${query ? `Enter finds “${escapeHtml(query)}” in the Stencil` : "Type a Block name, then Enter"}</p>`;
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
  return `
    <div class="command-line" data-command-line role="dialog" aria-label="Command line">
      <div class="cl-tabs" role="tablist">
        <button type="button" class="cl-tab" role="tab" data-cl-tab="actions" aria-selected="${tab === "actions"}">Actions</button>
        <button type="button" class="cl-tab" role="tab" data-cl-tab="blocks" aria-selected="${tab === "blocks"}">Blocks</button>
      </div>
      <div class="cl-list" role="listbox" data-cl-list>${rowsHtml(line.query, line.active)}</div>
      <div class="cl-rule"></div>
      <div class="cl-input-row">
        <span class="cl-search" aria-hidden="true">${icon("search")}</span>
        <input class="cl-input" data-command-input value="${escapeHtml(line.query)}" autocomplete="off" spellcheck="false" aria-label="Type an action" placeholder="Type an action" />
        <button type="button" class="cl-clear" data-command-clear aria-label="Close the command line">${icon("x", 14)}</button>
      </div>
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
    closeCommandLine();
    openLeftPanel("stencil");
    repaint();
    const search = document.querySelector<HTMLInputElement>("[data-stencil-search]");
    if (search) {
      search.value = line.query;
      search.dispatchEvent(new Event("input", { bubbles: true }));
      search.focus();
    }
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
  const count = searchCommands(line.query).length;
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
    openCommandLine();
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
