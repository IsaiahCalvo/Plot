import type { WordMarks } from "../document/word-marks.ts";
import { icon } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";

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
