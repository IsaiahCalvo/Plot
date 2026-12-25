import type { TextSide } from "../document/shapes.ts";
import type { WordMarks } from "../document/word-marks.ts";
import { icon } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";

/** Survey's one align button (SelectionQuickBar.jsx): it shows the side the words keep to, and a press takes the next. */
const SIDES: readonly TextSide[] = ["left", "center", "right"];
const ICONS = { left: "textLeft", center: "textCenter", right: "textRight" } as const;

export const nextSide = (side: TextSide): TextSide => SIDES[(SIDES.indexOf(side) + 1) % SIDES.length]!;

export const sideWord = (side: TextSide): string => (side === "center" ? "Text centered" : `Text ${side}`);

export function sideButtonHtml(side: TextSide, cls: string, attrs: string): string {
  return `<button type="button" class="${cls}" ${attrs} data-side="${side}" ${tipAttrs(`Align ${side}`, null)}>${icon(ICONS[side])}</button>`;
}

/** Survey's three align buttons, the words' own side lit. `attrsOf` says what a press writes. */
export function sideButtonsHtml(now: TextSide | null, cls: string, attrsOf: (side: TextSide) => string): string {
  return SIDES.map((side) => `<button type="button" class="${cls}${side === now ? " is-on" : ""}" ${attrsOf(side)} aria-pressed="${side === now}" ${tipAttrs(`Align ${side}`, null)}>${icon(ICONS[side])}</button>`).join("");
}

export type WordMark = "italic" | "underline" | "strike";
export const WORD_MARKS: readonly { readonly mark: WordMark; readonly label: string }[] = [
  { mark: "italic", label: "Italic" },
  { mark: "underline", label: "Underline" },
  { mark: "strike", label: "Strikethrough" },
];

export const isWordMark = (value: unknown): value is WordMark => WORD_MARKS.some((item) => item.mark === value);
export const markWord = (mark: WordMark, on: boolean): string => `${WORD_MARKS.find((item) => item.mark === mark)!.label} ${on ? "on" : "off"}`;

/** Italic, Underline and Strikethrough, in Survey's order after Bold. `attrsOf` says what a press writes. */
export function markButtonsHtml(now: WordMarks, cls: string, attrsOf: (mark: WordMark, on: boolean) => string): string {
  return WORD_MARKS.map(({ mark, label }) => {
    const on = now[mark] === true;
    return `<button type="button" class="${cls}${on ? " is-on" : ""}" ${attrsOf(mark, on)} aria-pressed="${on}" ${tipAttrs(label, null)}>${icon(mark)}</button>`;
  }).join("");
}

export function boldButtonHtml(on: boolean, cls: string, attrs: string): string {
  return `<button type="button" class="${cls}${on ? " is-on" : ""}" ${attrs} aria-pressed="${on}" ${tipAttrs("Bold", null)}>${icon("bold")}</button>`;
}
