import { parseSymbolKey, symbolKey, type PlanSymbolId, type SymbolKey, type SymbolStyle } from "../document/plan-symbols.ts";
import { edcArt } from "./figures-edc.ts";
import { LINE_INK, LINE_OPEN, lineArt } from "./figures-line.ts";
import { LENS_FIGURES } from "./figures-lens.ts";
import { letters, turnPath } from "./figures-kit.ts";

/**
 * A plan symbol as SVG in a 24-unit box. `key` is a Block figure ("camera")
 * or a Device's own symbol ("camera-ext@CD43-E", plan-symbols.ts). The job
 * picks the set: EDC's colored symbols (default) or the Line set. The PDF
 * reads this same SVG (print-figures.ts).
 */
/**
 * A Block's own figure, as its tile, ghost and plan show it. A labelled box
 * (equipment, switch, alarm panel) reads the Block's code: a wireless lock
 * gateway is GW and a paging adapter PA, not the amplifier's AMP that every
 * equipment tile used to show (real-user audit, Nov 17).
 */
export function blockFigureKey(block: { readonly figure: SymbolKey | string; readonly name: string; readonly symbol?: string }): SymbolKey {
  const figure = block.figure as SymbolKey;
  if (!LABEL_BOXES.has(figure)) return figure;
  const code = block.symbol ?? (/^[A-Z]{2,4}$/.test(block.name.trim()) ? block.name.trim() : "");
  return code ? symbolKey(figure as unknown as PlanSymbolId, false, code) : figure;
}

const LABEL_BOXES = new Set<string>(["equipment", "switch", "alarmPanel", "booster"]);

export function figureSvg(key: SymbolKey, extra = "", style: SymbolStyle = "edc", turnDeg = 0): string {
  return `<svg class="figure-svg" viewBox="0 0 24 24" overflow="visible" aria-hidden="true" ${extra}>${symbolBody(key, style, turnDeg)}</svg>`;
}

const cache = new Map<string, string>();

/**
 * `turnDeg` is how far the caller will turn the whole symbol: the corner
 * letters are drawn turned back by it, so they read upright at the box's top
 * and bottom right on the page, as Schneider sets them beside a turned symbol.
 */
export function symbolBody(key: SymbolKey, style: SymbolStyle = "edc", turnDeg = 0): string {
  const turn = ((turnDeg % 360) + 360) % 360;
  const hit = cache.get(`${style}|${key}|${turn}`);
  if (hit !== undefined) return hit;
  const { id, exterior, model, marks } = parseSymbolKey(key);
  const shared: string | undefined = HEAD_END[id as keyof typeof HEAD_END] ?? LENS_FIGURES[id as keyof typeof LENS_FIGURES];
  // EDC's own symbol, else the shared drawing (LENS, clocks, head-end boxes), else the Line drawing.
  // The Line set keeps to black ink: the shared drawings lose their blue.
  const drawn =
    style === "edc"
      ? (edcArt(id, exterior, model) ?? shared ?? lineArt(id, exterior, model) ?? HEAD_END.equipment)
      : (lineArt(id, exterior, model) ?? (shared ?? HEAD_END.equipment).replaceAll("#1f4e79", LINE_INK).replaceAll("#f4f7fb", LINE_OPEN).replaceAll("#dbe6f0", "#d9d9d9"));
  const marked = marks ? `${drawn}${corner(marks.t1, 3, turn)}${corner(marks.t2, 21, turn)}` : drawn;
  cache.set(`${style}|${key}|${turn}`, marked);
  return marked;
}

/**
 * A corner letter, right-aligned in the box: T1 at the top, T2 at the bottom,
 * as Schneider sets them. A white halo keeps it readable over the body.
 * Turned back by `turn` about the box's center, so it stays upright and in
 * its corner once the symbol turns.
 */
function corner(word: string, cy: number, turn: number): string {
  if (!word) return "";
  const h = 4.4;
  const cx = 23.6 - ((word.length * 0.6 + (word.length - 1) * 0.32) * h) / 2;
  const back = (svg: string): string => svg.replace(/ d="([^"]*)"/, (_all, d: string) => ` d="${turnPath(d, -turn, 12, 12)}"`);
  return `${back(letters({ ink: "#ffffff", w: 2.6 }, word, cx, cy, h))}${back(letters({ ink: "#000000", w: 0.9 }, word, cx, cy, h))}`;
}

/** Head-end boxes, the door and furniture: one drawing in both sets. */
const HEAD_END = {
  door: `
    <rect x="6.2" y="3.2" width="11.6" height="17.6" rx="0.6" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="15.1" cy="12.4" r="0.9" fill="#1f4e79"/>
    <path d="M6.2 3.2 L12 2.2 L17.8 3.2" fill="none" stroke="#1f4e79" stroke-width="1.2"/>`,
  acp: `
    <rect x="4" y="4.2" width="16" height="15.6" rx="1.2" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M7 8.2 h10 M7 11.4 h10 M7 14.6 h7" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
  switch: `
    <rect x="3.4" y="6.4" width="17.2" height="11.2" rx="1.4" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <rect x="5.4" y="9.2" width="2.2" height="5.4" rx="0.3" fill="#1f4e79"/>
    <rect x="8.6" y="9.2" width="2.2" height="5.4" rx="0.3" fill="#1f4e79"/>
    <rect x="11.8" y="9.2" width="2.2" height="5.4" rx="0.3" fill="#1f4e79"/>
    <rect x="15" y="9.2" width="2.2" height="5.4" rx="0.3" fill="#1f4e79"/>`,
  chair: `
    <circle cx="12" cy="7" r="2.2" fill="none" stroke="#1f4e79" stroke-width="1.4"/>
    <rect x="7" y="11" width="10" height="8" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.4"/>`,
  table: `
    <rect x="4" y="6" width="16" height="12" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.4"/>`,
  sofa: `
    <rect x="3" y="7" width="18" height="10" rx="1.5" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.4"/>
    <path d="M7 7 v10 M17 7 v10" stroke="#1f4e79" stroke-width="1.2"/>`,
  equipment: `
    <rect x="3.4" y="7" width="17.2" height="10" rx="1" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="7" cy="12" r="1.3" fill="#1f4e79"/>
    <path d="M10.4 10.4 h7 M10.4 13.6 h7" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
} as const;
