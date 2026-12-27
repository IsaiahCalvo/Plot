import "../vendor/survey-feel/TextAlignGrid.css";
import "../styles/text-align-card.css";
import { isTextEntryTarget } from "../document/history.ts";
import type { ShapeStyleEdit } from "../document/fill-style-actions.ts";
import { pt11Of } from "../document/paper-tokens.ts";
import { shapeTextHeightIn } from "../document/print-text.ts";
import { isTextRow, isTextSide, type CalloutGeom, type TextGeom, type TextRow, type TextSide } from "../document/shapes.ts";
import { textRowOf, textSideOf } from "../document/text-size.ts";
import {
  hasTextAlignRoom,
  TEXT_ALIGN_CELLS,
  TEXT_ALIGN_GLYPH_SIZE,
  TEXT_ALIGN_GLYPH_STOPS,
  TEXT_ALIGN_NO_ROOM_HINT,
  textAlignButtonLabel,
  textAlignCellIndex,
  textAlignKeyMove,
  textAlignRowIsLive,
} from "../vendor/survey-feel/textAlignGrid.js";
import { floatBeside } from "./float.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * Where the words sit in their box: one button that draws the nine spots with
 * the one in use lit, and a card with the same nine to pick from (KAL-1024).
 * Survey's TextAlignGrid.jsx in Plot's HTML, on Survey's own rules and CSS.
 */

export type TextAlignFacts = {
  /** Null when the picks differ. */
  readonly side: TextSide | null;
  readonly row: TextRow | null;
  /** A box taller than its words, so up and down show. */
  readonly room: boolean;
};

const common = <T>(values: readonly T[]): T | null => (values.every((value) => value === values[0]) ? values[0]! : null);

/** The words of these boxes, or null when one is a turned or lifted line, which has no box to sit in. */
export function textAlignFacts(geoms: readonly (TextGeom | CalloutGeom)[]): TextAlignFacts | null {
  if (geoms.length === 0 || geoms.some((geom) => geom.kind === "text" && geom.face)) return null;
  return {
    side: common(geoms.map(textSideOf)),
    row: common(geoms.map(textRowOf)),
    // In points on 11x17, the page he reads. The words' height has their padding in it.
    room: geoms.some((geom) => hasTextAlignRoom({ outerHeight: pt11Of(geom.heightIn * 72), textHeight: pt11Of(shapeTextHeightIn(geom.text, geom.widthIn, geom.sizePt, geom.weight === "regular") * 72) })),
  };
}

/** The spot in use, 0 to 8, or -1 when the picks differ. */
const spotOf = ({ side, row }: TextAlignFacts): number => (side && row ? textAlignCellIndex(side, row) : -1);

/** Which of the four places the button is in, so a repaint finds the same one again. */
export type TextAlignPlace = "bar" | "typing" | "row" | "panel";

/** `target` says whose words: `data-fs-ids` or `data-fs-tool`, as every style control does (fill-style-bind.ts). */
export function textAlignButtonHtml(facts: TextAlignFacts, place: TextAlignPlace, cls: string, target: string): string {
  const spot = spotOf(facts);
  const at = TEXT_ALIGN_GLYPH_STOPS;
  const dots = TEXT_ALIGN_CELLS.map((_, index) => `<circle class="text-align-glyph__dot${index === spot ? " is-current" : ""}" cx="${at[index % 3]}" cy="${at[Math.floor(index / 3)]}" r="2"/>`).join("");
  const size = TEXT_ALIGN_GLYPH_SIZE;
  const tip = tipAttrs("Text alignment", null, place === "typing" ? "bottom" : undefined).replace(/aria-label="[^"]*"/, `aria-label="${textAlignButtonLabel(facts.side, facts.row, spot < 0)}"`);
  return `<button type="button" class="${cls}" data-text-align="${place}" ${target} data-side="${facts.side ?? ""}" data-row="${facts.row ?? ""}"${facts.room ? " data-room" : ""} aria-haspopup="dialog" aria-expanded="false" ${tip}><svg class="text-align-glyph" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false">${dots}</svg></button>`;
}

export function textAlignGridHtml(facts: TextAlignFacts): string {
  const spot = spotOf(facts);
  const stop = Math.max(0, spot);
  const cells = TEXT_ALIGN_CELLS.map((cell, index) => {
    const live = textAlignRowIsLive(cell.verticalAlign, { verticalAlign: facts.row, canMoveUpDown: facts.room });
    const tip = tipAttrs(live ? cell.label : TEXT_ALIGN_NO_ROOM_HINT, null, "bottom").replace(/aria-label="[^"]*"/, `aria-label="${cell.label}"`);
    return `<button type="button" role="menuitemradio" class="text-align-grid__cell" aria-checked="${index === spot}"${live ? "" : ' aria-disabled="true"'} tabindex="${index === stop ? 0 : -1}" data-text-align-cell="${cell.verticalAlign}-${cell.textAlign}" ${tip}><span class="text-align-grid__dot" aria-hidden="true"></span></button>`;
  }).join("");
  return `<div class="text-align-grid" role="menu" aria-label="Text alignment" data-text-align-grid>${cells}</div>`;
}

type Host = {
  /** Sends both directions as one step. A string back means Plot refused it, and says why. */
  readonly pick: (button: HTMLElement, edit: ShapeStyleEdit) => string | void;
  readonly refuse: (why: string) => void;
};
/** `words`: the field he was typing in. It keeps the caret while the card is open. */
let open: (Host & { readonly root: HTMLElement; readonly key: string; readonly words: HTMLElement | null; button: HTMLElement; html: string; stop: () => void }) | null = null;

const keyOf = (button: HTMLElement): string =>
  ["data-text-align", "data-fs-ids", "data-fs-tool"].map((name) => (button.hasAttribute(name) ? `[${name}="${CSS.escape(button.getAttribute(name)!)}"]` : "")).join("");

function factsFrom({ dataset }: HTMLElement): TextAlignFacts {
  return { side: isTextSide(dataset.side) ? dataset.side : null, row: isTextRow(dataset.row) ? dataset.row : null, room: dataset.room !== undefined };
}

export function closeTextAlignCard(focus = false): void {
  if (!open) return;
  const { root, key, button, stop, words } = open;
  open = null;
  stop();
  root.remove();
  document.removeEventListener("pointerdown", onDown, true);
  button.classList.remove("is-open");
  button.setAttribute("aria-expanded", "false");
  if (!focus) return;
  if (words?.isConnected) return words.focus({ preventScroll: true });
  const land = (): void => document.querySelector<HTMLElement>(key)?.focus({ preventScroll: true });
  land();
  // The pick draws the button again a frame later.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!open && (!document.activeElement || document.activeElement === document.body)) land();
  }));
}

function onKey(event: KeyboardEvent): void {
  if (!open) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    return closeTextAlignCard(true);
  }
  const cells = [...open.root.querySelectorAll<HTMLElement>("[data-text-align-cell]")];
  const at = cells.indexOf(event.target as HTMLElement);
  // The arrows are the words' while he types. Anywhere else they step into the card, and never nudge the pick.
  if (at < 0 && isTextEntryTarget(event.target)) return;
  const facts = factsFrom(open.button);
  const next = textAlignKeyMove(event.key, at < 0 ? Math.max(0, spotOf(facts)) : at, (row) => textAlignRowIsLive(row, { verticalAlign: facts.row, canMoveUpDown: facts.room }));
  if (next === null) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  cells[next]?.focus({ preventScroll: true });
}

// From the start, so an open card hears Escape before the desk does: a paint can put the keys back on the desk.
if (typeof window !== "undefined") window.addEventListener("keydown", onKey, true);

function onDown(event: PointerEvent): void {
  if (!open || !(event.target instanceof Node) || open.root.contains(event.target) || open.button.contains(event.target)) return;
  closeTextAlignCard();
}

function hang(): void {
  if (!open) return;
  open.stop();
  const { button, root } = open;
  button.classList.add("is-open");
  button.setAttribute("aria-expanded", "true");
  const below = button.closest("[data-selection-bar], [data-text-edit-bar]")?.classList.contains("is-below");
  open.stop = floatBeside(root, button, { placement: button.dataset.textAlign === "panel" ? "left-start" : below ? "bottom" : "top", gap: 8 });
}

function onPick(event: MouseEvent): void {
  const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-text-align-cell]") : null;
  if (!open || !cell || cell.getAttribute("aria-disabled")) return;
  const [valign, align] = cell.dataset.textAlignCell!.split("-");
  if (!isTextRow(valign) || !isTextSide(align)) return;
  const { button, pick, refuse } = open;
  const refused = pick(button, { text: { align, valign } });
  closeTextAlignCard(true);
  if (typeof refused === "string") refuse(refused);
}

/** Opens the card beside its button; a second press shuts it. The keys go to the spot in use, or stay in the words he types. */
export function toggleTextAlignCard(button: HTMLElement, host: Host): void {
  const again = open?.button === button;
  closeTextAlignCard();
  if (again) return;
  const words = button.dataset.textAlign === "typing" && isTextEntryTarget(document.activeElement) ? (document.activeElement as HTMLElement) : null;
  const root = document.createElement("div");
  root.className = "sel-style-card text-align-card";
  // A press here leaves the typing open (text-edit.ts).
  root.dataset.keepsTextEdit = "";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Text alignment");
  const html = textAlignGridHtml(factsFrom(button));
  root.innerHTML = html;
  document.body.append(root);
  open = { ...host, root, key: keyOf(button), words, button, html, stop: () => {} };
  hang();
  // The caret stays in the words.
  root.addEventListener("pointerdown", (event) => event.preventDefault());
  root.addEventListener("click", onPick);
  document.addEventListener("pointerdown", onDown, true);
  if (!words) root.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
}

/** After a repaint: hold on to the new button and show its spot, or shut when it has gone. */
export function refreshTextAlignCard(): void {
  if (!open) return;
  if (!open.button.isConnected) {
    const next = document.querySelector<HTMLElement>(open.key);
    if (!next) return closeTextAlignCard();
    open.button = next;
    hang();
  }
  const html = textAlignGridHtml(factsFrom(open.button));
  if (html === open.html) return;
  open.html = html;
  open.root.innerHTML = html;
}
