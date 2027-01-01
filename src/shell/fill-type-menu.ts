import { watchLightMenu } from "./menu-away.ts";
import { HATCH_PATTERNS, hatchSegments, paperFactor } from "../document/hatch.ts";
import { floatBeside } from "./float.ts";

/**
 * The Fill type list: None, Solid, then every hatch with a tiny preview drawn
 * by the same engine that draws it on the sheet (hatch.ts). Arrow keys move,
 * Enter or a click picks, Esc closes.
 */

const PREVIEW = { w: 30, h: 18, inches: 1.2 };
/** Where the middle of a repeat sits, in inches, for the patterns whose first dash starts at 0. */
const REPEAT_MIDDLE: Record<string, readonly [number, number]> = {
  CROSS: [0.0625, 0], DASH: [0.0625, 0], INSUL: [0.0625, 0], SQUARE: [0.0625, -0.0625],
};
const previews = new Map<string, string>();

/**
 * A 30×18 px picture of a pattern at its paper size. Cached: the lines never change.
 *
 * At tile size a few patterns read as blank (UI audit 9: Concrete, Sand), so
 * the picture alone, never the sheet, gets two helps: dots (zero-length
 * dashes) draw on a heavier pen, and a pattern with too little ink in the
 * tile is drawn smaller until it has enough to read.
 */
export function hatchPreviewSvg(pattern: string): string {
  const hit = previews.get(pattern);
  if (hit) return hit;
  const px = PREVIEW.w / PREVIEW.inches;
  // The middle of a repeat sits in the middle of the tile, so what is cut off at one edge is cut off at the other.
  const [midX, midY] = REPEAT_MIDDLE[pattern] ?? [0, 0];
  const half = { x: PREVIEW.inches / 2, y: ((PREVIEW.h / PREVIEW.w) * PREVIEW.inches) / 2 };
  const box = { x0: midX - half.x, y0: midY - half.y, x1: midX + half.x, y1: midY + half.y };
  let scale = paperFactor(pattern);
  let segments = hatchSegments(pattern, box, scale);
  // Only the patterns drawn at a building's size (AR-CONC, AR-SAND, Gravel); Crosses stays sparse on purpose.
  for (let tries = 0; scale < 1 && tries < 4 && inkOf(segments) < MIN_INK_IN; tries += 1) {
    scale *= 0.7;
    segments = hatchSegments(pattern, box, scale);
  }
  const path = (list: typeof segments) =>
    list.map(([a, b]) => `M${(a.xIn * px).toFixed(1)} ${(a.yIn * px).toFixed(1)}L${(b.xIn * px).toFixed(1)} ${(b.yIn * px).toFixed(1)}`).join("");
  const dots = segments.filter(isDot);
  const lines = segments.filter((segment) => !isDot(segment));
  const svg = `<svg class="fs-preview" viewBox="${box.x0 * px} ${box.y0 * px} ${PREVIEW.w} ${PREVIEW.h}" width="${PREVIEW.w}" height="${PREVIEW.h}" aria-hidden="true"><path d="${path(lines)}" />${dots.length > 0 ? `<path class="fs-preview-dots" d="${path(dots)}" />` : ""}</svg>`;
  previews.set(pattern, svg);
  return svg;
}

/** Inches of ink a tile needs to read as a pattern, not as white: Crosses has about 4. */
const MIN_INK_IN = 4;
/** A dot is a zero-length dash. A dash cut short at the tile's edge (hatch.ts cuts exactly) is still a line. */
const DOT_IN = 1e-6;

function isDot([a, b]: [{ xIn: number; yIn: number }, { xIn: number; yIn: number }]): boolean {
  return Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn) < DOT_IN;
}

/** Ink in a tile: the length of the lines, each dot counted as a short dash. */
function inkOf(segments: readonly [{ xIn: number; yIn: number }, { xIn: number; yIn: number }][]): number {
  return segments.reduce((sum, [a, b]) => sum + Math.max(Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn), 0.04), 0);
}

let open: { root: HTMLElement; anchor: HTMLElement; close: () => void } | null = null;

export function closeFillTypeMenu(): void {
  open?.close();
}

export function openFillTypeMenu(anchor: HTMLElement, now: string, onPick: (value: string) => void): void {
  const again = open?.anchor === anchor;
  closeFillTypeMenu();
  if (again) return;
  const root = document.createElement("div");
  root.className = "fs-pop fs-type-menu";
  root.setAttribute("role", "listbox");
  root.setAttribute("aria-label", "Fill type");
  const option = (value: string, label: string, art: string) =>
    `<button type="button" role="option" class="fs-opt" data-value="${value}" aria-selected="${value === now}">${art}<span>${label}</span></button>`;
  root.innerHTML = [
    option("none", "None", `<span class="fs-type-dot fs-none"></span>`),
    option("solid", "Solid", `<span class="fs-type-dot fs-solid"></span>`),
    `<div class="fs-pop-sub">Hatch</div>`,
    ...HATCH_PATTERNS.map((pattern) => option(pattern.name, pattern.label, hatchPreviewSvg(pattern.name))),
  ].join("");
  document.body.append(root);
  const options = [...root.querySelectorAll<HTMLButtonElement>(".fs-opt")];
  const pick = (value: string | undefined): void => {
    if (!value) return;
    close();
    anchor.focus();
    onPick(value);
  };
  root.addEventListener("click", (event) => pick((event.target as Element).closest<HTMLElement>(".fs-opt")?.dataset.value));
  root.addEventListener("keydown", (event) => {
    const at = options.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = options[(at + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length];
      next?.focus();
    }
  });
  const onDown = (event: PointerEvent): void => {
    if (!root.contains(event.target as Node) && !anchor.contains(event.target as Node)) close();
  };
  document.addEventListener("pointerdown", onDown, true);
  const stop = floatBeside(root, anchor, { placement: "bottom-start", gap: 4, fitHeight: true, minHeight: 160 });
  function close(): void {
    if (!open || open.root !== root) return;
    stop();
    document.removeEventListener("pointerdown", onDown, true);
    root.remove();
    open = null;
  }
  open = { root, anchor, close };
  (options.find((o) => o.getAttribute("aria-selected") === "true") ?? options[0])?.focus();
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !open) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const { anchor } = open;
  open.close();
  anchor.focus();
}

// On the window, from the start: an armed tool must not hear this Escape first (line-card.ts).
if (typeof window !== "undefined") window.addEventListener("keydown", onKey, true);

watchLightMenu({
  isOpen: () => open !== null,
  holds: (target) => Boolean(open?.root.contains(target) || open?.anchor.contains(target)),
  close: () => open?.close(),
});
