import { closePhoneDrawer } from "./bind-chrome.ts";
import { icon } from "./icons.ts";
import { MARKER_KEY, TOOL_FACTS, toolKeyHint } from "./tool-labels.ts";
import type { DeskTool } from "../sheet/draw-ui.ts";

/**
 * The keyboard shortcut sheet (critique 3, finding 6): Rayon's "Keyboard
 * shortcuts  Alt Q", a two-column sheet grouped the way the dock is grouped.
 * It opens from `?`, F1 and Alt Q, the rail's keyboard button, the menu's
 * Help row and the command line. Tool letters read "W ↵": a letter opens the
 * command line and Enter (or Space) runs it.
 *
 * Like About, it lives on `document.body`, so the app's repaints leave it be.
 */

type Row = readonly [label: string, keys: string];
type Group = { readonly title: string; readonly rows: readonly Row[] };

function tools(list: readonly DeskTool[]): Row[] {
  return list.flatMap((tool) => {
    const hint = toolKeyHint(tool);
    return hint ? [[TOOL_FACTS[tool].label, hint] as const] : [];
  });
}

export function shortcutGroups(): readonly Group[] {
  return [
    {
      title: "How keys work",
      rows: [
        ["Type a command, then Enter or Space", "W ↵"],
        ["Repeat the last command", "Space"],
        ["Search every action", "Ctrl K"],
        ["Stop, or step back out of a mode", "Esc"],
      ],
    },
    { title: "Select and view", rows: [["Select", "V ↵"], ["Pan", "Space drag"], ["Zoom about the pointer", "Ctrl wheel"], ["Fit sheet", "Ctrl 0"], ["Zoom to 100%", "Ctrl 1"], ["Zoom in, out", "Ctrl + −"], ["Find a Device", "Ctrl F"], ["Next, previous Sheet", "Ctrl PgDn, PgUp"]] },
    {
      title: "Modes",
      rows: [
        ["Work the plan (Viewport mode)", "Double-click plan"],
        ["Work the title block", "Double-click block"],
        ["Back to the Sheet", "Esc"],
        ["15° steps while drawing", "Shift"],
      ],
    },
    { title: "Draw", rows: tools(["line", "wall", "arrow", "polyline", "rectangle", "circle", "polygon", "cloud", "pen", "text", "callout", "dimension", "zone", "opening"]) },
    { title: "Modify", rows: [...tools(["move", "copy", "rotate", "scale", "mirror", "trim", "offset", "fillet", "erase"]), ["Delete", "Del"], ["Undo", "Ctrl Z"], ["Redo", "Ctrl Y"], ["Group, ungroup", "Ctrl G, Ctrl ⇧ G"], ["Select all", "Ctrl A"]] },
    { title: "Place", rows: [["Block from the Stencil", "/"], ["Arm the Block on a tile", "↵"], ["Drop it at the cursor", "Arrows, ↵"], ["Notes frame", "N ↵"], ["Marker", `${MARKER_KEY} ↵`]] },
    { title: "Panels", rows: [["Show or hide the panel", "F7"], ["Layers", "F9"], ["Notes", "F10"], ["Schedules", "F11"], ["Snap on or off", "F3"]] },
    { title: "File", rows: [["Save now", "Ctrl S"], ["Issue the set to PDF", "Ctrl P"], ["This sheet", "? or F1"]] },
  ];
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderShortcutSheetHtml(): string {
  const groups = shortcutGroups()
    .map(
      (group) => `<section class="keys-group">
        <h3>${esc(group.title)}</h3>
        <dl>${group.rows.map(([label, keys]) => `<div class="keys-row"><dt>${esc(label)}</dt><dd><kbd>${esc(keys)}</kbd></dd></div>`).join("")}</dl>
      </section>`,
    )
    .join("");
  return `<div class="dialog-backdrop keys-backdrop" data-shortcut-sheet>
      <div class="dialog keys-dialog" role="dialog" aria-modal="true" aria-labelledby="keys-title">
        <div class="about-head">
          <h2 id="keys-title">Keyboard shortcuts</h2>
          <button type="button" class="about-close" data-shortcut-close aria-label="Close">${icon("x", 14)}</button>
        </div>
        <div class="keys-grid">${groups}</div>
      </div>
    </div>`;
}

export function closeShortcutSheet(): boolean {
  const open = document.querySelector("[data-shortcut-sheet]");
  open?.remove();
  window.removeEventListener("keydown", onKey, true);
  return open !== null;
}

function onKey(event: KeyboardEvent): void {
  if (event.key === "Escape" || event.key === "?" || event.key === "F1") {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeShortcutSheet();
  }
}

export function openShortcutSheet(): void {
  closeShortcutSheet();
  closePhoneDrawer();
  document.body.insertAdjacentHTML("beforeend", renderShortcutSheetHtml());
  const root = document.querySelector<HTMLElement>("[data-shortcut-sheet]");
  root?.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (target === root || target.closest("[data-shortcut-close]")) {
      closeShortcutSheet();
    }
  });
  window.addEventListener("keydown", onKey, true);
  root?.querySelector<HTMLButtonElement>("[data-shortcut-close]")?.focus();
}

/** `?`, F1 and Alt Q anywhere but a text field; any `[data-open-shortcuts]` click. */
if (typeof document !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotShortcuts) {
    marks.__plotShortcuts = true;
    document.addEventListener("click", (event) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-open-shortcuts]")) return;
      if (document.querySelector(".file-popover:not([hidden])")) {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      }
      openShortcutSheet();
    });
    window.addEventListener(
      "keydown",
      (event) => {
        if (document.querySelector("[data-shortcut-sheet]")) return;
        const inField = event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]") !== null;
        const alt = event.altKey && !event.ctrlKey && !event.metaKey && event.code === "KeyQ";
        if (event.key === "F1" || alt || (event.key === "?" && !inField && !event.ctrlKey && !event.metaKey)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          openShortcutSheet();
        }
      },
      true,
    );
  }
}
