import { closePhoneDrawer } from "./bind-chrome.ts";
import { icon } from "./icons.ts";
import { MARKER_KEY, TOOL_FACTS, TOOL_LETTERS, ZOOM_EXTENTS_ALIAS, ZOOM_PREVIOUS_ALIAS } from "./tool-labels.ts";
import type { DeskTool } from "../sheet/draw-ui.ts";
import { SELECT_MODES } from "../sheet/select-mode.ts";
import { KEYMAP, keyCaps, matchesShortcut, MOD_TEXT, SAME_PRESS, SHIFT_TEXT, type ShortcutId } from "./keymap.ts";
import { assignKey, canChange, chordOf, eventChord, isChanged, listenForKey, resetKey, type KeyInUse } from "./key-custom.ts";
import { repaintApp } from "./contracts.ts";

/**
 * The Keyboard shortcuts window, Survey's (KeyboardShortcutsOverlay.jsx): the same sections in the
 * same order, one row per act, each key in a box with " + " between its parts and "or" between two
 * ways. Click a key and press the new one to change it (key-custom.ts keeps it on the device);
 * Reset puts Plot's own back. Plot's typed names, panels and tables follow Survey's sections.
 * It opens from `?`, F1, Alt Q and Ctrl /, the rail's keyboard button, the menus and Search.
 *
 * Like About, it lives on `document.body`, so the app's repaints leave it be.
 */

/** A key he can change, as a keymap binding, or words for one he can't (a click, an arrow). */
export type Way = string | { readonly fixed: string };
export type Row = readonly [label: string, ways: readonly Way[]];
export type Group = { readonly title: string; readonly rows: readonly Row[] };

const fixed = (...parts: readonly string[]): Way => ({ fixed: parts.join(" + ") });

/** A row straight from the keymap: its words and every key it answers to. */
function keys(id: ShortcutId, label: string = KEYMAP[id].label): Row {
  const spec: { readonly keys: readonly string[]; readonly also?: readonly string[] } = KEYMAP[id];
  const seen = new Set<string>();
  const ways = [...spec.keys, ...(spec.also ?? [])].filter((binding) => {
    const chord = chordOf(binding);
    if (SAME_PRESS.has(binding) || seen.has(chord)) return false;
    seen.add(chord);
    return true;
  });
  return [label, ways];
}

/** Survey's letters, Pan first as there: one press takes the tool. */
function letterTools(): Row[] {
  const letters = Object.entries(TOOL_LETTERS).sort(([, a], [, b]) => Number(b === "pan") - Number(a === "pan"));
  return letters.flatMap(([letter, tool]) => [[tool === "select" ? SELECT_MODES[0].label : TOOL_FACTS[tool].label, [letter]] as const, ...(tool === "select" ? [keys("select-lasso"), keys("select-text")] : tool === "erase" ? [keys("erase-partial")] : [])]);
}

const typed = (name: string): Way => ({ fixed: `${name}, then Enter` });

/** The tools with no letter: he types the name and Enter runs it. */
function typedTools(): Row[] {
  const lettered = new Set<DeskTool>(Object.values(TOOL_LETTERS));
  return (Object.keys(TOOL_FACTS) as DeskTool[]).flatMap((tool) => {
    const { label, key, alias } = TOOL_FACTS[tool];
    const name = key ?? alias;
    // Hyperlink has a key of its own, listed under Edit.
    return lettered.has(tool) || tool in KEYMAP || !name ? [] : [[label, [typed(name)]] as const];
  });
}

export function shortcutGroups(): readonly Group[] {
  return [
    { title: "Tools", rows: letterTools() },
    {
      title: "View",
      rows: [
        keys("zoom-in"),
        keys("zoom-out"),
        ["Zoom at the pointer", [fixed(MOD_TEXT, "Wheel")]],
        keys("fit-sheet"),
        keys("fit-width"),
        keys("full-screen"),
        keys("fit-height"),
        keys("keep-zoom"),
        keys("zoom-selection"),
        ["Hold to pan", [fixed("Space")]],
        keys("page-up", "Scroll up one screen"),
        keys("page-down", "Scroll down one screen"),
        keys("first-sheet", "First page"),
        keys("last-sheet", "Last page"),
        keys("prev-sheet", "Previous page"),
        keys("next-sheet", "Next page"),
        keys("snap", "Turn snapping on or off"),
        keys("object-track"),
        keys("polar-track"),
        keys("ortho"),
        keys("minimap"),
      ],
    },
    {
      title: "Search",
      rows: [keys("command-line"), keys("find"), keys("find-next", "Next match"), keys("find-prev", "Previous match"), keys("grid-replace", "Find and replace words"), keys("replace-all")],
    },
    {
      title: "Edit",
      rows: [
        keys("hyperlink"),
        keys("undo"),
        keys("redo"),
        keys("select-all", "Select everything on the page"),
        keys("copy"),
        keys("cut"),
        keys("paste", "Paste at the pointer"),
        keys("paste-in-place"),
        keys("duplicate"),
        ["Drag a copy", [fixed(MOD_TEXT, "Drag")]],
        keys("delete"),
        ["Nudge", [fixed("Arrow keys")]],
        ["Nudge further", [fixed(SHIFT_TEXT, "Arrow keys")]],
        keys("forward"),
        keys("front"),
        keys("backward"),
        keys("back"),
        keys("group"),
        keys("ungroup"),
        keys("edit-text", "Edit the picked text or Tag"),
        keys("text-bold", "Bold, while you type in a Text box"),
        keys("stop", "Deselect, or put the tool down"),
      ],
    },
    { title: "Selecting", rows: [["Add to the selection", [fixed(SHIFT_TEXT, "Click")]], ["Remove from the selection", [fixed("Alt", "Click")]]] },
    {
      title: "Drawing",
      rows: [
        ["Place the next point", [fixed("Click")]],
        ["Lock the next segment to 15°, 45° or 90° (set in Settings)", [fixed(SHIFT_TEXT, "Click")]],
        keys("finish", "Finish the shape"),
        ["Discard the unfinished shape", ["Escape"]],
        keys("repeat-command", "Repeat the last command, with Select on"),
        ["Work inside the plan or the title block", [fixed("Double-click")]],
      ],
    },
    { title: "Measure", rows: [keys("measure-length"), keys("measure-perimeter"), keys("measure-area")] },
    {
      title: "Typed names",
      rows: [...typedTools(), ["Keynotes frame", [typed("N")]], ["Keynote", [typed(MARKER_KEY)]], ["Zoom extents", [typed(ZOOM_EXTENTS_ALIAS)]], ["Zoom previous", [typed(ZOOM_PREVIOUS_ALIAS)]]],
    },
    {
      title: "Panels",
      rows: [
        ...(["pane-1", "pane-2", "pane-3", "pane-4", "pane-5", "pane-6", "pane-7", "pane-8", "pane-9", "pane-fold"] as const).map((id) => keys(id)),
        keys("left-panel"),
        keys("panel-layers", "Go to Layers"),
        keys("card"),
        keys("panel-stencil"),
        keys("next-pane"),
        keys("prev-pane"),
      ],
    },
    { title: "Pages panel", rows: [keys("rename-sheet", "Rename the page"), keys("sheet-earlier", "Move the page earlier"), keys("sheet-later", "Move the page later")] },
    {
      title: "Schedules",
      rows: [
        keys("pick-list"),
        keys("grid-filter"),
        keys("grid-reapply"),
        keys("grid-hide-columns"),
        keys("grid-show-columns"),
        keys("grid-insert-rows"),
        keys("grid-delete-rows"),
        keys("grid-repeat"),
        keys("grid-paste-special"),
        keys("grid-go-to"),
        keys("grid-visible-cells"),
        keys("grid-note"),
      ],
    },
    {
      title: "Terminal table",
      rows: [
        ["Next field", [fixed("Tab")]],
        ["Same field, next row", [fixed("Enter")]],
        keys("row-add", "Add a terminal below"),
        keys("row-delete", "Delete the terminal"),
        keys("sheet-earlier", "Move the terminal up"),
        keys("sheet-later", "Move the terminal down"),
      ],
    },
    { title: "Menus", rows: [keys("open-menu", "Open the right-click menu"), ["Walk a menu", [fixed("Up"), fixed("Down"), fixed("Home"), fixed("End")]], ["Pick in a menu", [fixed("Enter"), fixed("Space")]], ["Close a menu or window", ["Escape"]]] },
    { title: "Document", rows: [keys("save", "Save"), keys("print"), keys("next-tab"), keys("prev-tab")] },
    { title: "Help", rows: [keys("shortcuts", "Show or hide this list")] },
  ];
}

/** Every key in use, with its row's words, so a clash can name what has it. */
function inUse(): KeyInUse[] {
  const listed = shortcutGroups().flatMap((group) => group.rows.flatMap(([label, ways]) => ways.flatMap((way) => (typeof way === "string" ? [{ chord: chordOf(way), label }] : []))));
  const rest = (Object.keys(KEYMAP) as ShortcutId[]).flatMap((id) => (KEYMAP[id].keys as readonly string[]).map((binding) => ({ chord: chordOf(binding), label: KEYMAP[id].label })));
  return [...listed, ...rest];
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The key that waits for a new press, by its chord, and why the last press was refused. */
let editing: string | null = null;
let problem = "";
const LISTENING = "Press keys…";

function wayHtml(way: Way, label: string): string {
  if (typeof way !== "string") return `<kbd class="keys-fixed">${esc(way.fixed)}</kbd>`;
  const chord = chordOf(way);
  const caps = keyCaps(way).join(" + ");
  if (!canChange(chord)) return `<kbd class="keys-fixed">${esc(caps)}</kbd>`;
  const words = editing === chord ? LISTENING : caps;
  const reset = isChanged(chord) ? `<button type="button" class="keys-reset" data-key-reset="${esc(chord)}" aria-label="Reset shortcut for ${esc(label)}">Reset</button>` : "";
  return `<button type="button" class="keys-field" data-key="${esc(chord)}" aria-label="Shortcut for ${esc(label)}, ${esc(words)}">${esc(words)}</button>${reset}`;
}

function rowsHtml(): string {
  return shortcutGroups()
    .map(
      (group) => `<section class="keys-group">
        <h3>${esc(group.title)}</h3>
        <dl>${group.rows.map(([label, ways]) => `<div class="keys-row"><dt>${esc(label)}</dt><dd>${ways.map((way) => wayHtml(way, label)).join('<span class="keys-or">or</span>')}</dd></div>`).join("")}</dl>
      </section>`,
    )
    .join("");
}

export function renderShortcutSheetHtml(): string {
  return `<div class="dialog-backdrop keys-backdrop" data-shortcut-sheet>
      <div class="dialog keys-dialog" role="dialog" aria-modal="true" aria-labelledby="keys-title">
        <div class="about-head">
          <h2 id="keys-title">Keyboard shortcuts</h2>
          <button type="button" class="rw-x" data-shortcut-close aria-label="Close keyboard shortcuts">${icon("sClose", 13)}</button>
        </div>
        <p class="keys-how">To change a shortcut, click it, then press the new keys.</p>
        <p class="keys-problem" role="alert" data-key-problem hidden></p>
        <div class="keys-grid" tabindex="0" aria-label="Shortcut list">${rowsHtml()}</div>
      </div>
    </div>`;
}

/** Paint the rows again after a change, with the keys where they were. The same key can sit in two rows. */
function repaintRows(at?: { readonly chord: string; readonly nth: number }): void {
  const root = document.querySelector<HTMLElement>("[data-shortcut-sheet]");
  const list = root?.querySelector<HTMLElement>(".keys-grid");
  if (!root || !list) return;
  list.innerHTML = rowsHtml();
  const said = root.querySelector<HTMLElement>("[data-key-problem]")!;
  said.hidden = problem === "";
  said.textContent = problem;
  if (at) root.querySelectorAll<HTMLElement>(`[data-key="${CSS.escape(at.chord)}"]`)[at.nth]?.focus({ preventScroll: true });
}

function stopListening(): void {
  editing = null;
  listenForKey(null);
}

/** Survey's field: the box says "Press keys…" and the next press is its new key. Escape or a click away lets go. */
function startListening(button: HTMLElement, chord: string): void {
  const root = button.closest<HTMLElement>("[data-shortcut-sheet]")!;
  const nth = [...root.querySelectorAll(`[data-key="${CSS.escape(chord)}"]`)].indexOf(button);
  problem = "";
  editing = chord;
  repaintRows({ chord, nth });
  const field = document.activeElement as HTMLElement;
  field.classList.add("is-listening");
  const done = (): void => {
    field.removeEventListener("blur", away);
    stopListening();
    repaintRows({ chord, nth });
  };
  const away = (): void => {
    if (editing !== chord) return;
    stopListening();
    // The click that took the keys away still lands on what it pressed: only this box changes back.
    document.querySelectorAll<HTMLElement>(".keys-field.is-listening").forEach((box) => {
      const way = shortcutGroups().flatMap((group) => group.rows).flatMap(([, ways]) => ways).find((one) => typeof one === "string" && chordOf(one) === chord) as string;
      box.classList.remove("is-listening");
      box.textContent = keyCaps(way).join(" + ");
      box.setAttribute("aria-label", (box.getAttribute("aria-label") ?? "").replace(LISTENING, box.textContent));
    });
  };
  field.addEventListener("blur", away);
  listenForKey((event) => {
    if (event.key === "Tab") return; // The keys move on, and the box lets go.
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.key === "Escape") return done();
    const pressed = eventChord(event);
    if (!pressed) return;
    const error = assignKey(chord, pressed, inUse());
    problem = error ?? "";
    if (error) {
      const said = root.querySelector<HTMLElement>("[data-key-problem]")!;
      said.hidden = false;
      said.textContent = error;
      return;
    }
    done();
    repaintApp.peek()?.();
  });
}

/** Where the keys were when the sheet opened: they go back there when it shuts (fault 101). */
let opener: HTMLElement | null = null;

export function closeShortcutSheet(): boolean {
  stopListening();
  problem = "";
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
    const field = target.closest<HTMLElement>("[data-key]");
    const reset = target.closest<HTMLElement>("[data-key-reset]");
    if (target === root || target.closest("[data-shortcut-close]")) {
      closeShortcutSheet();
    } else if (field) {
      if (editing !== field.dataset.key) startListening(field, field.dataset.key ?? "");
    } else if (reset) {
      const chord = reset.dataset.keyReset ?? "";
      const nth = [...root!.querySelectorAll(`[data-key-reset="${CSS.escape(chord)}"]`)].indexOf(reset);
      problem = resetKey(chord, inUse()) ?? "";
      repaintRows({ chord, nth });
      repaintApp.peek()?.();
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
