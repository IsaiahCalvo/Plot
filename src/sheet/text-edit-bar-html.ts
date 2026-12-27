import { hasBorder, TEXT_BACKGROUNDS, type TextBackground } from "../document/text-background.ts";
import { textSizeChoices } from "../document/text-size.ts";
import { icon } from "../shell/icons.ts";
import { keyText } from "../shell/keymap.ts";
import { textAlignButtonHtml, type TextAlignFacts } from "../shell/text-align-card.ts";
import { markButtonsHtml, type WordMark } from "../shell/text-side.ts";
import { tipAttrs } from "../shell/tooltip.ts";
import type { WordMarks } from "../document/word-marks.ts";

/**
 * Rayon's text bar (Fit and Finish, Oct '26): while you type into a Text box
 * or a Callout on the canvas, its controls sit right beside the words, so you
 * never cross to the right panel. Each control is one the right panel already
 * has for text (Size, Weight, Outline color, Background; Add arrow from the
 * Callout's menu), and each sends the same action, so Undo and the panel agree.
 */

export type TextBarFacts = {
  readonly kind: "text" | "callout";
  readonly shapeId: string;
  /** Canvas points (text-size.ts). */
  readonly sizePt: number;
  readonly bold: boolean;
  /** Where the words sit in their box. Absent on a turned or lifted line, which has no box to sit in. */
  readonly align?: TextAlignFacts;
  readonly marks?: WordMarks;
  /** The words' color, when it is not the outline's. */
  readonly ink?: string;
  /** The outline's, and a Callout's arrow's. */
  readonly color: string;
  /** 0 to 1. */
  readonly opacity: number;
  /** Null: one lifted or turned line, with no box behind it to set. */
  readonly background: TextBackground | null;
  /** Read-only job or locked Layer: the bar shows the look but changes nothing. */
  readonly off?: boolean;
};

export type TextBarControl = "size" | "bold" | WordMark | "ink" | "align" | "color" | "background" | "arrow";

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const caret = `<svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>`;

function select(id: TextBarControl, label: string, options: readonly { value: string; label: string; on: boolean }[], off: string): string {
  const opts = options.map((o) => `<option value="${esc(o.value)}"${o.on ? " selected" : ""}>${esc(o.label)}</option>`).join("");
  return `<span class="pp-select teb-select teb-${id}"><select data-teb="${id}" aria-label="${esc(label)}" ${off}>${opts}</select>${caret}</span>`;
}

/** The Size list reads short here ("6.3 pt"); the right panel's says which one is the plan note. */
function sizeOptions(sizePt: number): { value: string; label: string; on: boolean }[] {
  return textSizeChoices(sizePt).map((o) => ({ ...o, label: o.label.replace(/, plan note$/, "") }));
}

export function textBarHtml(facts: TextBarFacts): string {
  const off = facts.off ? "disabled" : "";
  const ink = facts.ink ?? facts.color;
  const alpha = String(Math.round(facts.opacity * 100));
  const parts = [
    select("size", "Text size", sizeOptions(facts.sizePt), off),
    `<button type="button" class="teb-btn${facts.bold ? " is-on" : ""}" data-teb="bold" aria-pressed="${facts.bold}" ${tipAttrs("Bold", keyText("text-bold"), "bottom")} ${off}>${icon("bold")}</button>`,
    markButtonsHtml(facts.marks ?? {}, "teb-btn", (mark) => `data-teb="${mark}" ${off}`),
    ...(facts.align ? [textAlignButtonHtml(facts.align, "typing", "teb-btn", `data-teb="align" data-fs-ids="${esc(facts.shapeId)}" ${off}`)] : []),
    `<button type="button" class="fs-swatch teb-swatch" data-teb="ink" data-fs-ids="${esc(facts.shapeId)}" data-fs-color="${esc(ink)}" data-fs-opacity="${alpha}" style="--swatch:${esc(ink)}" ${tipAttrs("Text color", null, "bottom")} ${off}></button>`,
    // With no border the words' color is the only one.
    ...(!facts.background || facts.kind === "text" && !hasBorder(facts.background) ? [] : [`<button type="button" class="fs-swatch teb-swatch" data-teb="color" data-fs-ids="${esc(facts.shapeId)}" data-fs-color="${esc(facts.color)}" data-fs-opacity="${alpha}" style="--swatch:${esc(facts.color)}" ${tipAttrs("Outline color", null, "bottom")} ${off}></button>`]),
  ];
  if (facts.background) {
    const backgrounds = TEXT_BACKGROUNDS.map((b) => ({ value: b.value, label: b.label, on: b.value === facts.background }));
    parts.push(`<span class="teb-rule" aria-hidden="true"></span>`, select("background", "Background", backgrounds, off));
  }
  if (facts.kind === "callout") {
    parts.push(`<span class="teb-rule" aria-hidden="true"></span>`, `<button type="button" class="teb-btn" data-teb="arrow" ${tipAttrs("Add arrow", null, "bottom")} ${off}>${icon("arrow")}</button>`);
  }
  return parts.join("");
}

export type Rect = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

/**
 * Where the bar goes: above the box, its left edge on the box's, and below
 * the box when there is no room above, either at the view's top edge or
 * under the chrome floating over the canvas there (the page tabs, the mode
 * strip). It never leaves the view.
 */
export function textBarSpot(box: Rect, view: Rect, w: number, h: number, gap = 8, blocks: readonly Rect[] = []): { left: number; top: number; below: boolean } {
  const left = Math.min(Math.max(box.left, view.left + gap), view.right - w - gap);
  const hits = (top: number): boolean => blocks.some((b) => left < b.right && left + w > b.left && top < b.bottom && top + h > b.top);
  const above = box.top - gap - h;
  if (above >= view.top + gap && !hits(above)) return { left, top: above, below: false };
  const below = Math.max(Math.min(box.bottom + gap, view.bottom - h - gap), view.top + gap);
  // No room under it either (a tall box): above stays, pressed against the top.
  if (hits(below) && !hits(Math.max(above, view.top + gap))) return { left, top: Math.max(above, view.top + gap), below: false };
  return { left, top: below, below: true };
}
