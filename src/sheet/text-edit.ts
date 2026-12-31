import { isReadOnlyTab } from "../shell/read-only.ts";
import { icon } from "../shell/icons.ts";
import { followMoves } from "../shell/follow-moves.ts";
import { matchesShortcut, windowKey } from "../shell/keymap.ts";
import type { TextRow } from "../document/shapes.ts";
import { PX_PER_IN } from "./camera.ts";
import { paintedScale } from "./viewport-camera.ts";

/**
 * Text boxes and Callouts are typed in place, on the canvas, the way Survey's
 * `TextEditOverlay.jsx`, draw.io and Rayon do it. There is no dialog.
 *
 * The keys follow Survey, which Isaiah already uses every day:
 * - Enter is a new line, as in any text box.
 * - Esc leaves and KEEPS what was typed (Survey's Drawboard contract).
 * - Ctrl+Enter also leaves and keeps it. Tab walks into the text bar beside the
 *   box (text-edit-bar.ts) when one shows, else leaves and keeps it. Tab never
 *   walks out to the page.
 * - A press anywhere else leaves and keeps it.
 * One edit session is one write, so it is one undo step. A new box left empty
 * is not placed, and emptying an old box leaves its text as it was.
 */

/** `sizePt`: the words' own size in canvas points (text-size.ts); absent is 9.75. */
export type TextBox = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number; readonly sizePt?: number; readonly regular?: boolean; readonly color?: string; readonly side?: "left" | "center" | "right"; readonly row?: TextRow; readonly italic?: boolean; readonly underline?: boolean; readonly strike?: boolean };

type Session = {
  node: HTMLElement;
  field: HTMLTextAreaElement;
  shapeId: string | null;
  seed: string;
  onCommit: (text: string) => void;
  onCancel: () => void;
  /** He cleared words that were there and left the box. Falls back to onCancel. */
  onEmpty: (() => void) | null;
  /** Enter leaves and keeps it (a Tag is one line). */
  singleLine: boolean;
};

let live: Session | null = null;
let stopSizing: (() => void) | null = null;

/**
 * Presses here leave the typing open: the bar of text controls beside it
 * (text-edit-bar.ts) and the color popover that bar opens.
 */
const KEEPS_EDIT = "[data-keeps-text-edit], .fs-color-pop";

const watchers = new Set<() => void>();

/** Told when typing starts, stops, or its box is painted anew. */
export function onTextEditChange(watch: () => void): () => void {
  watchers.add(watch);
  return () => watchers.delete(watch);
}

function changed(): void {
  watchers.forEach((watch) => watch());
}

/** The Text box or Callout being typed into on the plan, or null. */
export function textEditTarget(): { readonly shapeId: string; readonly node: HTMLElement; readonly field: HTMLTextAreaElement } | null {
  const s = live;
  return s && s.shapeId && !s.node.classList.contains("is-on-screen") ? { shapeId: s.shapeId, node: s.node, field: s.field } : null;
}

/** Main hands these in, so the canvas, the menu and Enter/F2 share one path. */
type Host = {
  find(shapeId: string): { box: TextBox; text: string } | null;
  commit(shapeId: string, text: string): void;
  /** The box is this tall while he types; null puts the mark back as it is in the job. */
  grew?(shapeId: string, heightIn: number | null): void;
};
let host: Host | null = null;

export function provideShapeTextEditing(next: Host): void {
  host = next;
}

export function isEditingText(): boolean {
  return live !== null;
}

function layerNode(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-viewport] [data-text-layer]");
}

function hideOriginal(shapeId: string | null): void {
  if (!shapeId) return;
  document.querySelectorAll<HTMLElement>(`[data-text-shape="${CSS.escape(shapeId)}"]`).forEach((node) => {
    node.style.visibility = "hidden";
  });
}

function showOriginal(shapeId: string | null): void {
  if (!shapeId) return;
  document.querySelectorAll<HTMLElement>(`[data-text-shape="${CSS.escape(shapeId)}"]`).forEach((node) => {
    node.style.visibility = "";
  });
}

/*
 * Words are typed at the size they print, as Survey's TextEditOverlay does: the
 * box holds its size from the first letter to the last, at any zoom, so nothing
 * jumps when he leaves it (KAL-1001). Words too small to read are read by
 * zooming in, which the open box follows.
 */
function fit(field: HTMLTextAreaElement): void {
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight}px`;
}

const growers = new Set<() => void>();

/** Told when the words being typed make their box taller or shorter. */
export function onTextEditGrow(watch: () => void): () => void {
  growers.add(watch);
  return () => growers.delete(watch);
}

/** The height of the box being typed in, in inches of the page, or 0. */
export function typedBoxHeightIn(): number {
  return live && !live.node.classList.contains("is-on-screen") ? live.node.offsetHeight / PX_PER_IN : 0;
}

let toldHeight = 0;

function typed(field: HTMLTextAreaElement): void {
  fit(field);
  const height = typedBoxHeightIn();
  if (height === toldHeight) return;
  toldHeight = height;
  if (live?.shapeId) host?.grew?.(live.shapeId, height);
  growers.forEach((watch) => watch());
}

function close(keep: boolean): void {
  const s = live;
  if (!s) return;
  live = null;
  if (s.shapeId) document.body.removeAttribute("data-typing-words");
  stopSizing?.();
  stopSizing = null;
  document.removeEventListener("pointerdown", onOutside, true);
  document.removeEventListener("click", onPressless, true);
  s.node.remove();
  showOriginal(s.shapeId);
  if (s.shapeId) host?.grew?.(s.shapeId, null);
  const text = s.field.value.replace(/\s+$/, "");
  if (keep && text.trim() !== "" && text !== s.seed) {
    s.onCommit(text);
  } else if (keep && text.trim() === "" && s.seed.trim() !== "" && s.onEmpty) {
    s.onEmpty();
  } else {
    s.onCancel();
  }
  document.querySelector<HTMLElement>("[data-desk]")?.focus({ preventScroll: true });
  changed();
}

/**
 * Survey's pair under the box (TextEditOverlay.jsx): the cross throws the typing away, the tick keeps
 * it. They hold their size on screen at any zoom.
 */
function addTicks(node: HTMLElement): void {
  const pair = document.createElement("div");
  pair.className = "text-ticks";
  pair.innerHTML = `<button type="button" class="text-tick" data-text-tick="discard" aria-label="Discard changes" data-tip="Discard changes">${icon("x")}</button><button type="button" class="text-tick is-keep" data-text-tick="keep" aria-label="Keep text" data-tip="Keep text">${icon("check")}</button>`;
  // The words keep the caret until the click lands.
  pair.addEventListener("pointerdown", (event) => event.preventDefault());
  pair.addEventListener("click", (event) => {
    const which = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-text-tick]")?.dataset.textTick : undefined;
    if (!which) return;
    event.stopPropagation();
    close(which === "keep");
  });
  node.append(pair);
  let shown = 0;
  // While anything moves: a zoom or a glide changes the page's scale, not the pair's.
  const size = (): void => {
    if (live?.node !== node) return;
    const zoom = node.offsetWidth > 0 ? paintedScale(node) || 1 : 1;
    if (zoom !== shown) node.style.setProperty?.("--tick-scale", String(1 / zoom));
    shown = zoom;
  };
  size();
  stopSizing = followMoves(() => node, size);
}

/** Commit whatever is open. Safe to call when nothing is. */
export function commitTextEditor(): void {
  close(true);
}

let openedAt = 0;

function onOutside(event: PointerEvent): void {
  if (event.timeStamp <= openedAt) return;
  const target = event.target;
  if (live && target instanceof Node && live.node.contains(target)) return;
  if (target instanceof Element && target.closest(KEEPS_EDIT)) return;
  // Survey: a click away from a new box only ends the typing. It does not start the next box too.
  if (live?.shapeId === null && target instanceof Element && target.closest("[data-viewport]")) {
    event.preventDefault();
    event.stopPropagation();
  }
  close(true);
}

/**
 * VoiceOver, voice control and a plugged-in switch click a button with no press before it. The box used to stay
 * open over the next tool and Undo, so the words and the undo steps got out of order (KAL-1016).
 */
function onPressless(event: MouseEvent): void {
  if (event.detail !== 0 || event.timeStamp <= openedAt) return;
  const target = event.target;
  if (!(target instanceof Element) || live?.node.contains(target) || target.closest(KEEPS_EDIT)) return;
  close(true);
}

function onKey(event: KeyboardEvent): void {
  // Ctrl+0, 1, 2 and Ctrl +/- type nothing: they go on to the view, and the open box follows it (KAL-1007).
  // Save and Print take the words he just typed with them.
  if (windowKey(event)) {
    if (matchesShortcut(event, "save") || matchesShortcut(event, "print")) close(true);
    return;
  }
  // Every key belongs to the text: no tool letter, Space-pan or desk Ctrl+Z.
  event.stopPropagation();
  // With the text bar beside the box, Tab walks into it, so its controls are reachable by keys.
  if (event.key === "Tab" && focusTextBar(event.shiftKey)) {
    event.preventDefault();
    return;
  }
  const leaves = event.key === "Enter" && (event.ctrlKey || event.metaKey || (live?.singleLine === true && !event.shiftKey));
  if (event.key === "Escape" || event.key === "Tab" || leaves) {
    event.preventDefault();
    close(true);
  }
}

/** Focus the text bar's first control (last with Shift). False when no bar is showing. */
function focusTextBar(last: boolean): boolean {
  const controls = [...document.querySelectorAll<HTMLElement>("[data-text-edit-bar]:not([hidden]) :is(button, select):not(:disabled)")];
  const to = last ? controls.at(-1) : controls[0];
  if (!to) return false;
  to.focus();
  return true;
}

/** Back to the words, caret where it was. */
export function focusTextEditor(): void {
  live?.field.focus({ preventScroll: true });
}

/**
 * Size, weight and color changed from the text bar while typing: the box
 * takes them from the job at once, so he sees what he is getting.
 */
export function restyleTextEditor(): void {
  const s = live;
  if (!s || !s.shapeId || !host || s.node.classList.contains("is-on-screen")) return;
  const found = host.find(s.shapeId);
  if (!found) return;
  styleBox(s.node, found.box);
  fit(s.field);
  changed();
}

/** Italic, underline, strikethrough and the middle or bottom of the box show while you type (draw.css has the looks). */
function markWords(node: HTMLElement, box: TextBox): void {
  if (box.row) node.dataset.row = box.row;
  else delete node.dataset.row;
  for (const mark of ["italic", "underline", "strike"] as const) {
    if (box[mark]) node.dataset[mark] = "";
    else delete node.dataset[mark];
  }
}

function styleBox(node: HTMLElement, box: TextBox): void {
  if (box.regular) node.dataset.weight = "regular";
  else delete node.dataset.weight;
  markWords(node, box);
  node.style.fontSize = box.sizePt ? `${(box.sizePt / 9.75) * 13}px` : "";
  node.style.color = box.color ?? "";
  node.style.textAlign = box.side ?? "";
  node.style.left = `${box.xIn * PX_PER_IN}px`;
  node.style.top = `${box.yIn * PX_PER_IN}px`;
  node.style.width = `${Math.max(box.widthIn, 0.6) * PX_PER_IN}px`;
  node.style.minHeight = `${Math.max(box.heightIn, 0.25) * PX_PER_IN}px`;
}

/** A label on a page Plot draws (a riser label): its spot on screen, in CSS px. */
export type ScreenBox = { readonly left: number; readonly top: number; readonly width: number; readonly height: number; readonly fontPx: number; readonly align: "left" | "right" };

export function openTextEditor(input: {
  box: TextBox;
  /** Float the editor over the page here instead of in the plan's text layer. */
  screen?: ScreenBox;
  seed: string;
  shapeId?: string | null;
  label: string;
  onCommit: (text: string) => void;
  onCancel?: () => void;
  onEmpty?: () => void;
  singleLine?: boolean;
}): boolean {
  // Only looking: words typed here would be thrown away.
  if (isReadOnlyTab()) return false;
  commitTextEditor();
  const screen = input.screen;
  const layer = screen ? document.body : layerNode();
  if (!layer) return false;
  const node = document.createElement("div");
  node.className = `shape-text is-editing${screen ? " is-on-screen" : ""}`;
  node.dataset.textEditor = "";
  if (input.box.regular || screen) node.dataset.weight = "regular";
  markWords(node, input.box);
  const w = Math.max(input.box.widthIn, 0.6);
  const h = Math.max(input.box.heightIn, 0.25);
  if (screen) {
    // A label on a page Plot draws floats over the page, not on the paper, so it keeps a readable 12 px.
    const font = Math.max(screen.fontPx, 12);
    const grow = font / Math.max(screen.fontPx, 1);
    // Inside the desk's own box, so the rails never cover the start of a right-aligned label.
    const room = document.querySelector<HTMLElement>("[data-desk]")?.getBoundingClientRect() ?? { left: 0, right: window.innerWidth };
    const width = Math.min(Math.max(screen.width * grow + 24, 160), room.right - room.left - 8);
    const want = screen.align === "right" ? screen.left + screen.width - width : screen.left;
    const left = Math.min(Math.max(room.left + 4, want), room.right - 4 - width);
    node.style.cssText = `position:fixed;left:${left}px;top:${screen.top}px;width:${width}px;min-height:${screen.height * grow}px;font-size:${font}px;text-align:${screen.align}`;
  } else {
    node.style.cssText = `left:${input.box.xIn * PX_PER_IN}px;top:${input.box.yIn * PX_PER_IN}px;width:${w * PX_PER_IN}px;min-height:${h * PX_PER_IN}px${input.box.side ? `;text-align:${input.box.side}` : ""}${input.box.sizePt ? `;font-size:${(input.box.sizePt / 9.75) * 13}px` : ""}${input.box.color ? `;color:${input.box.color}` : ""}`;
  }
  const field = document.createElement("textarea");
  field.className = "shape-text-edit";
  field.dataset.kind = "text";
  field.rows = 1;
  field.spellcheck = true;
  field.setAttribute("aria-label", input.label);
  field.value = input.seed;
  node.append(field);
  layer.append(node);
  field.addEventListener("keydown", onKey);
  field.addEventListener("input", () => typed(field));
  // Presses inside the editor stay there: the desk must not pick or pan.
  node.addEventListener("pointerdown", (event) => event.stopPropagation());
  live = { node, field, shapeId: input.shapeId ?? null, seed: input.seed, onCommit: input.onCommit, onCancel: input.onCancel ?? (() => {}), onEmpty: input.onEmpty ?? null, singleLine: input.singleLine === true };
  hideOriginal(live.shapeId);
  // The box being typed in has its own line and its own two buttons: the pick's frame and handles would lie on them.
  if (live.shapeId) document.body.setAttribute("data-typing-words", "");
  // A cloud stays round the words while they change, as a plain border does, and so does a color behind them.
  const placed = live.shapeId ? document.querySelector<HTMLElement>(`[data-text-shape="${CSS.escape(live.shapeId)}"]`) : null;
  if (placed?.hasAttribute("data-cloud")) node.dataset.cloud = "";
  else if (placed?.style.background) node.style.background = placed.style.background;
  fit(field);
  toldHeight = typedBoxHeightIn();
  if (!screen && !input.singleLine) addTicks(node);
  field.focus({ preventScroll: true });
  field.setSelectionRange(field.value.length, field.value.length);
  if (input.seed) field.select();
  // Listening at once: a busy browser runs a press before a timer that was due first, and the box then missed the press
  // that should have shut it. The press that opened it is older than this and is let by.
  openedAt = performance.now();
  document.addEventListener("pointerdown", onOutside, true);
  document.addEventListener("click", onPressless, true);
  changed();
  return true;
}

/** Double-click, double-tap, Enter, F2, the menu's Edit text: all come here. */
export function editShapeTextInPlace(shapeId: string): boolean {
  const found = host?.find(shapeId);
  if (!found || !host) return false;
  const commit = host.commit;
  return openTextEditor({
    box: found.box,
    seed: found.text,
    shapeId,
    label: "Edit the text",
    onCommit: (text) => commit(shapeId, text),
    // AutoCAD and Visio drop a text whose words were all erased. The old words used
    // to come back when he clicked away, as if the edit had not taken.
    onEmpty: () => commit(shapeId, ""),
  });
}

/**
 * A full repaint replaces the text layer. The editor is carried over to the new
 * one with its text and caret, so a toast or a save never throws the typing away.
 */
export function reattachTextEditor(): void {
  const s = live;
  if (!s || s.node.isConnected) return;
  if (s.node.classList.contains("is-on-screen")) {
    document.body.append(s.node);
    s.field.focus({ preventScroll: true });
    changed();
    return;
  }
  const layer = layerNode();
  if (!layer) {
    close(true);
    return;
  }
  const start = s.field.selectionStart;
  const end = s.field.selectionEnd;
  layer.append(s.node);
  const found = s.shapeId ? host?.find(s.shapeId) : null;
  if (found) styleBox(s.node, found.box);
  fit(s.field);
  hideOriginal(s.shapeId);
  // Not while a control of the text bar has the keys (a Size list he is choosing from).
  const elsewhere = document.activeElement instanceof Element && document.activeElement.closest(KEEPS_EDIT);
  if (!elsewhere) {
    s.field.focus({ preventScroll: true });
    s.field.setSelectionRange(start, end);
  }
  changed();
}
