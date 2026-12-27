import { isShapeLocked } from "../document/mark-facts.ts";
import "../styles/text-edit-bar.css";
import { isLayerLocked } from "../document/layers.ts";
import type { PlotAction } from "../document/model.ts";
import type { ShapeStyleEdit } from "../document/fill-style-actions.ts";
import type { Shape } from "../document/shapes.ts";
import { parseTextBackground, textBackgroundOf } from "../document/text-background.ts";
import { parseTextSize, textRegular, textSizeLabel, textSizeOf } from "../document/text-size.ts";
import { isColorPopoverOpen, openColorPopover } from "../shell/color-popover.ts";
import { saveState } from "../shell/contracts.ts";
import { matchesShortcut, windowKey } from "../shell/keymap.ts";
import { applyStyleEdit } from "../shell/fill-style-bind.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { startAddArrow } from "./callout-arrow-ui.ts";
import { editDesk, say } from "./edit-command.ts";
import { FLOATING_CHROME } from "./selection-bar-pick.ts";
import { closeTextAlignCard, refreshTextAlignCard, textAlignFacts, toggleTextAlignCard } from "../shell/text-align-card.ts";
import { isWordMark, markWord } from "../shell/text-side.ts";
import { parseWordMarks, wordsInk } from "../document/word-marks.ts";
import { textBarHtml, textBarSpot, type TextBarControl, type TextBarFacts } from "./text-edit-bar-html.ts";
import { commitTextEditor, focusTextEditor, onTextEditChange, restyleTextEditor, textEditTarget } from "./text-edit.ts";

/**
 * The text bar on the canvas (text-edit-bar-html.ts says what is on it). It
 * shows while a placed Text box or Callout is typed into, sits above the box
 * (below it at the top edge), follows the box through zoom and pan, and goes
 * when the typing does. Its presses keep the typing open (text-edit.ts
 * KEEPS_EDIT), and a mouse pick hands the keys back to the words.
 */

const GAP = 8;
let bar: HTMLElement | null = null;
let frame = 0;
let lastSpot = "";
/** The last press in the bar was a mouse or finger, not a key: after a change, back to typing. */
let byPointer = false;

function shapeNow(): { shape: Shape; sheetId: string } | null {
  const target = textEditTarget();
  const d = editDesk();
  const shape = target && d ? d.sheet.shapes.find((one) => one.id === target.shapeId) : undefined;
  return shape && d && (shape.geom.kind === "text" || shape.geom.kind === "callout") ? { shape, sheetId: d.sheet.id } : null;
}

export function textBarFacts(shape: Shape, off: boolean): TextBarFacts | null {
  const geom = shape.geom;
  if (geom.kind !== "text" && geom.kind !== "callout") return null;
  const lifted = geom.kind === "text" && geom.face ? geom.face : null;
  const align = textAlignFacts([geom]);
  return {
    kind: geom.kind,
    shapeId: shape.id,
    sizePt: textSizeOf(geom),
    bold: lifted ? lifted === "bold" : !textRegular(geom),
    ...(align ? { align } : {}),
    marks: parseWordMarks(geom),
    ink: wordsInk({ geom, stroke: shape.stroke }),
    color: shape.stroke.color,
    opacity: shape.stroke.opacity ?? 1,
    background: lifted ? null : textBackgroundOf(geom),
    ...(off ? { off: true } : {}),
  };
}

function readOnly(shape: Shape): boolean {
  const d = editDesk();
  return saveState.get() === "readonly" || panelAction.peek() === null || (d ? isShapeLocked(d.sheet, shape) : false);
}

function hide(): void {
  cancelAnimationFrame(frame);
  frame = 0;
  const leaving = bar;
  bar = null;
  lastSpot = "";
  if (!leaving) return;
  closeTextAlignCard();
  leaving.classList.add("is-leaving");
  const ms = Number.parseFloat(getComputedStyle(leaving).getPropertyValue("--teb-out")) || 0;
  window.setTimeout(() => leaving.remove(), ms);
}

/** Draws the bar for the box being typed in, or takes it away. */
export function paintTextBar(): void {
  const now = shapeNow();
  const facts = now ? textBarFacts(now.shape, readOnly(now.shape)) : null;
  if (!now || !facts) return hide();
  if (!bar) {
    bar = document.createElement("div");
    bar.className = "text-edit-bar";
    bar.dataset.textEditBar = "";
    bar.dataset.keepsTextEdit = "";
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", facts.kind === "text" ? "Text" : "Callout");
    document.body.append(bar);
    bindBar(bar);
  }
  const html = textBarHtml(facts);
  if (bar.dataset.html !== html) {
    const had = (document.activeElement as HTMLElement | null)?.closest?.("[data-text-edit-bar]") ? (document.activeElement as HTMLElement).dataset.teb : undefined;
    bar.innerHTML = html;
    bar.dataset.html = html;
    // A key user stays on the control he was using.
    if (had) bar.querySelector<HTMLElement>(`[data-teb="${had}"]`)?.focus();
  }
  bar.dataset.tebShape = facts.shapeId;
  place();
  refreshTextAlignCard();
  if (!frame) follow();
}

/** Every frame while typing: a zoom, a pan, a glide or a growing box moves the bar with it. */
function follow(): void {
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!bar) return;
    place();
    follow();
  });
}

function place(): void {
  const target = textEditTarget();
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  if (!bar || !target || !desk) return;
  const box = target.node.getBoundingClientRect();
  const view = desk.getBoundingClientRect();
  const blocks = [...document.querySelectorAll(FLOATING_CHROME)].map((node) => node.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  const key = [box.left, box.top, box.bottom, view.left, view.top, view.right, view.bottom, bar.offsetWidth, ...blocks.map((b) => `${b.left},${b.bottom},${b.right}`)].join("|");
  if (key === lastSpot) return;
  lastSpot = key;
  const spot = textBarSpot(box, view, bar.offsetWidth, bar.offsetHeight, GAP, blocks);
  // Off the view altogether (panned away while typing): out of sight, still open.
  bar.hidden = box.bottom < view.top || box.top > view.bottom || box.right < view.left || box.left > view.right;
  bar.classList.toggle("is-below", spot.below);
  bar.style.left = `${Math.round(spot.left)}px`;
  bar.style.top = `${Math.round(spot.top)}px`;
}

function send(action: PlotAction, done: string): void {
  const sender = panelAction.peek();
  if (!sender || saveState.get() === "readonly") return say("This job is open read-only", "error");
  const refused = sender(action, done, true);
  if (typeof refused === "string") say(refused, "error");
  afterChange();
}

function afterChange(): void {
  restyleTextEditor();
  paintTextBar();
  if (byPointer) focusTextEditor();
}

/** Bold on or off for the box being typed in. Ctrl+B does the same. */
export function toggleTextBold(): void {
  const now = shapeNow();
  const facts = now ? textBarFacts(now.shape, readOnly(now.shape)) : null;
  if (!now || !facts || facts.off) return;
  const weight = facts.bold ? "regular" : "bold";
  send({ type: "setTextLook", sheetId: now.sheetId, shapeIds: [now.shape.id], look: { weight } }, weight === "bold" ? "Text bold" : "Text regular");
}

function recolor(control: HTMLElement, edit: ShapeStyleEdit): string | void {
  const refused = applyStyleEdit(control, edit, true);
  restyleTextEditor();
  paintTextBar();
  return refused;
}

function act(id: TextBarControl, control: HTMLElement): void {
  const now = shapeNow();
  if (!now) return;
  const { shape, sheetId } = now;
  const ids = [shape.id];
  if (id === "bold") toggleTextBold();
  else if (isWordMark(id)) {
    const on = control.getAttribute("aria-pressed") !== "true";
    send({ type: "setTextLook", sheetId, shapeIds: ids, look: { [id]: on } }, markWord(id, on));
  }
  else if (id === "align") toggleTextAlignCard(control, { pick: recolor, refuse: (why) => say(why, "error") });
  else if (id === "size" && control instanceof HTMLSelectElement) {
    const sizePt = parseTextSize(Number(control.value));
    if (sizePt !== null) send({ type: "setTextSize", sheetId, shapeIds: ids, sizePt }, `Text at ${textSizeLabel(sizePt)}`);
  } else if (id === "background" && control instanceof HTMLSelectElement) {
    const background = parseTextBackground(control.value);
    if (background) send({ type: "setTextBackground", sheetId, shapeIds: ids, background }, "Background changed");
  } else if (id === "ink" && bar?.querySelector('[data-teb="color"]')) {
    // A box with a border keeps two colors; without one the words' color is the box's own, below.
    openColorPopover({
      anchor: control,
      label: "Text color",
      value: control.dataset.fsColor || null,
      findAnchor: () => bar?.querySelector<HTMLElement>('[data-teb="ink"]') ?? null,
      onPick: (hex) => recolor(control, { text: { ink: hex } }),
    });
  } else if (id === "color" || id === "ink") {
    const pct = Number(control.dataset.fsOpacity ?? 100);
    openColorPopover({
      anchor: control,
      label: id === "ink" ? "Text color" : "Outline color",
      value: control.dataset.fsColor || null,
      opacity: pct / 100,
      findAnchor: () => bar?.querySelector<HTMLElement>(`[data-teb="${id}"]`) ?? null,
      onPick: (hex, opacity) => {
        // The right panel's swatch sends the same step (fill-style-bind.ts).
        const alpha = opacity !== undefined && Math.round(opacity * 100) !== pct ? { opacity } : {};
        return recolor(control, { stroke: { color: hex, ...alpha } });
      },
    });
  } else if (id === "arrow" && shape.geom.kind === "callout") {
    // The new arrow's tip is the next click on the plan, so the typing is kept and closed first.
    commitTextEditor();
    startAddArrow(shape.id);
  }
}

function controlOf(event: Event): HTMLElement | null {
  return event.target instanceof Element ? event.target.closest<HTMLElement>("[data-teb]:not(:disabled)") : null;
}

function bindBar(node: HTMLElement): void {
  node.addEventListener("pointerdown", (event) => {
    byPointer = true;
    // A button press leaves the caret in the words; a list needs the focus to open.
    if (event.target instanceof Element && !event.target.closest("select")) event.preventDefault();
  });
  // The color popover hands the keys back to its swatch when it closes: a mouse user goes back to typing.
  node.addEventListener("focusin", (event) => {
    if (byPointer && event.target instanceof Element && event.target.matches('[data-teb="color"], [data-teb="ink"]') && !isColorPopoverOpen()) focusTextEditor();
  });
  node.addEventListener("click", (event) => {
    const control = controlOf(event);
    if (!control || control instanceof HTMLSelectElement) return;
    act(control.dataset.teb as TextBarControl, control);
  });
  node.addEventListener("change", (event) => {
    const control = controlOf(event);
    if (control) act(control.dataset.teb as TextBarControl, control);
  });
  node.addEventListener("keydown", (event) => {
    // The window's own keys (zoom, Save, Print) work from here too.
    if (windowKey(event)) return;
    // Keys in the bar are the bar's: no tool letter, Space-pan or desk Delete.
    event.stopPropagation();
    byPointer = false;
    const controls = [...node.querySelectorAll<HTMLElement>("button:not(:disabled), select:not(:disabled)")];
    const at = controls.indexOf(event.target as HTMLElement);
    const outOfEnd = event.key === "Tab" && ((event.shiftKey && at === 0) || (!event.shiftKey && at === controls.length - 1));
    if (event.key === "Escape" || outOfEnd) {
      event.preventDefault();
      focusTextEditor();
    }
  });
}

/** Ctrl+B in the words: bold on or off, as in any text box. */
function onWordsKey(event: KeyboardEvent): void {
  const target = textEditTarget();
  if (!target || event.target !== target.field) return;
  if (matchesShortcut(event, "text-bold")) {
    event.preventDefault();
    byPointer = true;
    toggleTextBold();
  }
}

let bound = false;

export function bindTextEditBar(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  onTextEditChange(paintTextBar);
  document.addEventListener("keydown", onWordsKey, true);
}
