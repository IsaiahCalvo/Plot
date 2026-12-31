import { drawingNow, morphDrawing, type Drawing } from "../vendor/survey-feel/utils/sampleMorph.js";
import { motionMs } from "./motion-time.ts";

/**
 * A pick changes the small drawings beside it: the ending on the Ends button, the dashes on Style, the
 * wave on Pen type. Each one turns into the next, as in Survey and Walkthru, never a jump (KAL-1064).
 *
 * Plot draws its chrome anew after an edit, so the drawings are read before it and matched by the button
 * they stand on after it. Under "Reduce motion" the new drawing is there at once.
 */
const SAMPLES = ".set-pill > svg, [data-sel-style] > svg, .ends-tile > svg";
/** Hatch pictures are many loose lines: one fades into the next. */
const PICTURES = "[data-fs-type] svg.fs-preview";
/** The chrome's own CSS colors these lines, and a stylesheet beats an attribute. */
const PAINT = ["fill", "fill-opacity", "stroke", "stroke-opacity", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-dashoffset"];

type Kept = { readonly markup: string; readonly look: Drawing | null; readonly moving: boolean };
type Run = { readonly markup: string; look: Drawing | null };

/** What each drawing on the move is turning into. */
const running = new Map<SVGSVGElement, Run>();

/** The samples on screen, each under the name of its button. The caret at the end of a pill is no sample. */
function samplesNow(query: string): Map<string, SVGSVGElement> {
  const found = new Map<string, SVGSVGElement>();
  const seen = new Map<string, number>();
  for (const svg of document.querySelectorAll<SVGSVGElement>(query)) {
    if (svg.previousElementSibling || svg.getClientRects().length === 0) continue;
    const button = svg.closest<HTMLElement>("button");
    if (!button) continue;
    const { selStyle, lineOpen, lineEnd, fsIds, fsTool } = button.dataset;
    const name = [selStyle, lineOpen, lineEnd, fsTool, fsIds, "fsType" in button.dataset].join("|");
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    found.set(`${name}#${count}`, svg);
  }
  return found;
}

function put(svg: SVGSVGElement, html: string, step: boolean): void {
  svg.innerHTML = html;
  if (!step) return;
  for (const piece of svg.querySelectorAll<SVGElement>("path, g")) {
    for (const name of PAINT) {
      const value = piece.getAttribute(name);
      if (value !== null) piece.style.setProperty(name, value);
    }
  }
}

function play(name: string, svg: SVGSVGElement, markup: string, from: Drawing, ms: number): void {
  const run: Run = { markup, look: from };
  const until = performance.now() + ms;
  running.set(svg, run);
  morphDrawing(svg, markup, {
    from, ms,
    draw: (html) => {
      put(svg, html, html !== markup);
      if (html !== markup) run.look = drawingNow(svg) ?? run.look;
    },
    done: () => {
      running.delete(svg);
      const left = until - performance.now();
      if (svg.isConnected || left < 16 || !run.look) return;
      // The chrome was drawn again on the way: go on from here in the new drawing.
      const next = samplesNow(SAMPLES).get(name);
      if (next && !running.has(next) && next.innerHTML === markup) play(name, next, markup, run.look, left);
    },
  });
}

/** Run an edit or a repaint; every small drawing it changes glides to its new shape. */
export function glideSamples<T>(change: () => T): T {
  const ms = motionMs("--motion-collapse");
  if (ms <= 0) return change();
  const before = new Map<string, Kept>();
  for (const [name, svg] of samplesNow(SAMPLES)) {
    const run = running.get(svg);
    before.set(name, { markup: run?.markup ?? svg.innerHTML, look: drawingNow(svg), moving: run !== undefined });
  }
  const pictures = new Map([...samplesNow(PICTURES)].map(([name, svg]) => [name, svg.outerHTML]));
  const glide = (): void => {
    for (const [name, svg] of samplesNow(SAMPLES)) {
      const was = before.get(name);
      if (!was?.look || running.has(svg)) continue;
      const markup = svg.innerHTML;
      if (markup === was.markup && !was.moving) continue;
      before.delete(name);
      play(name, svg, markup, was.look, ms);
    }
    for (const [name, svg] of samplesNow(PICTURES)) {
      const was = pictures.get(name);
      if (was === undefined || was === svg.outerHTML) continue;
      pictures.delete(name);
      svg.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: ms / 2, easing: "ease-out" });
    }
  };
  const result = change();
  glide();
  // The bar over a picked mark is drawn in the frame after the edit.
  requestAnimationFrame(glide);
  return result;
}
