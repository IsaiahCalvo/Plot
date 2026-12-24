import { closePhoneDrawer } from "./bind-chrome.ts";
import { icon } from "./icons.ts";
import { MARKER_KEY, TOOL_FACTS, toolKeyHint } from "./tool-labels.ts";
import type { DeskTool } from "../sheet/draw-ui.ts";
import { allKeysText, bindingText, KEYMAP, keyText, matchesShortcut, MOD_TEXT, type ShortcutId } from "./keymap.ts";

/**
 * The keyboard shortcut sheet (critique 3, finding 6), Survey's list since
 * KAL-988 (Rayon's two columns before), grouped the way the dock is grouped.
 * It opens from `?`, F1 and Alt Q, the rail's keyboard button, the menu's
 * Help row and the command line. Survey's letters read "R" and take
 * their tool at once; the rest read "W ↵", typed names Enter (or Space) runs.
 *
 * Like About, it lives on `document.body`, so the app's repaints leave it be.
 */

type Row = readonly [label: string, keys: string];
type Group = { readonly title: string; readonly rows: readonly Row[] };

/** A row straight from the keymap: its words and every key it answers to. */
function keys(id: ShortcutId, label: string = KEYMAP[id].label): Row {
  return [label, allKeysText(id)];
}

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
        ["Take a tool", "R"],
        ["Type a command, then Enter or Space", "W ↵"],
        ["Repeat the last command in Select mode", "Enter or Space"],
        keys("finish", "Finish or leave the active tool"),
        keys("command-line"),
        keys("stop"),
      ],
    },
    {
      title: "Select and view",
      rows: [
        ["Select", "V"],
        ["Pan", "M, or hold Space"],
        ["Zoom about the pointer", `${MOD_TEXT} wheel`],
        keys("fit-sheet"),
        keys("fit-width"),
        keys("fit-height"),
        ["Zoom in, out", `${keyText("zoom-in")}, ${keyText("zoom-out")}`],
        keys("zoom-selection"),
        keys("minimap"),
        keys("find"),
        ["Find next, the one before", `${keyText("find-next")}, ${keyText("find-prev")}`],
        keys("grid-replace", "Find and replace words"),
        ["Down, up one screen", `${keyText("page-down")}, ${keyText("page-up")}`],
        ["First, last Page", `${keyText("first-sheet")}, ${keyText("last-sheet")}`],
        keys("keep-zoom"),
        ["Next, previous Page", `${keyText("next-sheet")}, ${keyText("prev-sheet")}`],
      ],
    },
    {
      title: "Modes",
      rows: [
        ["Work the plan (Viewport mode)", "Double-click plan"],
        ["Work the title block", "Double-click block"],
        ["Back to the Page", keyText("stop")],
        ["15° steps while drawing", "Shift"],
      ],
    },
    { title: "Draw", rows: tools(["line", "wall", "arrow", "polyline", "rectangle", "circle", "polygon", "cloud", "hatch", "pen", "highlighter", "text", "callout", "dimension", "matchline", "zone", "divider", "opening", "pathway"]) },
    {
      title: "Modify",
      rows: [
        ...tools(["move", "copy", "rotate", "scale", "mirror", "trim", "offset", "fillet", "erase"]),
        keys("erase-partial"),
        keys("hyperlink"),
        ["Edit selected text or Tag, or rename the open Page", "F2"],
        keys("delete"),
        keys("undo"),
        keys("redo"),
        ["Group, ungroup", `${keyText("group")}, ${keyText("ungroup")}`],
        ["Copy, cut, paste", `${keyText("copy")}, ${keyText("cut")}, ${keyText("paste")}`],
        keys("paste-in-place"),
        keys("duplicate"),
        keys("select-all"),
        keys("select-lasso"),
        keys("select-text"),
        ["Bring forward, send backward", `${keyText("forward")}, ${keyText("backward")}`],
        ["Bring to front, send to back", `${keyText("front")}, ${keyText("back")}`],
      ],
    },
    { title: "Place", rows: [keys("panel-stencil"), ["Pick the Block on a tile", "↵"], ["Drop it at the cursor", "Arrows, ↵"], ["Keynotes frame", "N ↵"], ["Keynote", `${MARKER_KEY} ↵`]] },
    { title: "Panels", rows: [keys("left-panel"), ["Left panels but Search text, in order", `${keyText("pane-1")} to ${keyText("pane-9")}`], keys("pane-fold"), keys("card"), keys("panel-layers"), keys("command-line", "Find a setting or command"), keys("snap"), keys("object-track"), keys("polar-track"), keys("ortho")] },
    { title: "File", rows: [keys("save"), keys("issue"), keys("shortcuts", "This sheet")] },
    {
      // The menu keys every menu takes now (menu-keys.ts), and F6, which was in no list.
      title: "Menus and windows",
      rows: [
        keys("open-menu", "Open the right-click menu"),
        ["Walk a menu", "↑ ↓, Home, End"],
        ["Pick in a menu", "↵ or Space"],
        ["Close a menu or window", keyText("stop")],
        ["Next, previous pane", `${keyText("next-pane")}, ${keyText("prev-pane")}`],
      ],
    },
    {
      title: "Schedules",
      rows: [[KEYMAP["grid-go-to"].label, `${keyText("grid-go-to")}, ${bindingText(KEYMAP["grid-go-to"].also[0])}`], keys("pick-list")],
    },
    {
      title: "Pages",
      rows: [keys("sheet-earlier", "Move the Page earlier"), keys("sheet-later", "Move the Page later")],
    },
    {
      title: "Terminal table",
      rows: [["Next field", "Tab"], ["Same field, next row", "↵"], keys("row-add", "Add a terminal below"), keys("row-delete", "Delete the terminal"), keys("sheet-earlier", "Move the terminal up"), keys("sheet-later", "Move the terminal down")],
    },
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
          <button type="button" class="rw-x" data-shortcut-close aria-label="Close keyboard shortcuts">${icon("sClose", 13)}</button>
        </div>
        <div class="keys-grid" tabindex="0" aria-label="Shortcut list">${groups}</div>
      </div>
    </div>`;
}

/** Where the keys were when the sheet opened: they go back there when it shuts (fault 101). */
let opener: HTMLElement | null = null;

export function closeShortcutSheet(): boolean {
  const open = document.querySelector<HTMLElement>("[data-shortcut-sheet]");
  const had = open?.contains(document.activeElement) ?? false;
  open?.remove(); // dialog-fade.ts plays the exit
  window.removeEventListener("keydown", onKey, true);
  // Esc or the X shut the sheet and the keys fell on the next rail button, not the one that opened it.
  const back = opener;
  opener = null;
  if (open && had && back?.isConnected && back.getClientRects().length > 0) back.focus({ preventScroll: true });
  return open !== null;
}

function onKey(event: KeyboardEvent): void {
  if (matchesShortcut(event, "stop") || (matchesShortcut(event, "shortcuts") && !event.altKey)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeShortcutSheet();
  }
}

export function openShortcutSheet(): void {
  closeShortcutSheet();
  const from = document.activeElement;
  opener = from instanceof HTMLElement && from !== document.body ? from : null;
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
        // `?` types a question mark in a field; F1 and Alt Q open the sheet from anywhere.
        const typed = event.key === "?";
        if (matchesShortcut(event, "shortcuts") && !(typed && inField)) {
          event.preventDefault();
          event.stopImmediatePropagation();
          openShortcutSheet();
        }
      },
      true,
    );
  }
}
