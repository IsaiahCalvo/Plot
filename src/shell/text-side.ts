import type { TextSide } from "../document/shapes.ts";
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

export function boldButtonHtml(on: boolean, cls: string, attrs: string): string {
  return `<button type="button" class="${cls}${on ? " is-on" : ""}" ${attrs} aria-pressed="${on}" ${tipAttrs("Bold", null)}>${icon("bold")}</button>`;
}
