import { beforeSlotPatch } from "../shell/paint-slots.ts";

/**
 * A change that lays the riser out again (Devices sent to another closet, a closet added, Undo) moves boxes and
 * labels the user never touched. Drawn at once they jumped (riser walk, Nov 14: sending one speaker zone to IDF 10
 * shifted six closets a quarter inch). Each closet and label now glides from where it was to where the change put
 * it, as a closet dragged among its mates already does (riser-trace.ts slide), and a branch or backbone that is new
 * fades in. A change that moves nothing (a label he dragged, a pick) glides nothing.
 */

export const GLIDE_MS = 160;

type Spot = { readonly x: number; readonly y: number };
type Snap = {
  readonly sheet: string;
  readonly closets: ReadonlyMap<string, Spot>;
  readonly labels: ReadonlyMap<string, Spot>;
  readonly groups: ReadonlySet<string>;
  readonly lines: ReadonlySet<string>;
};

const OWNED = "[data-riser-closet], [data-open-closet], [data-riser-under], [data-riser-pick], [data-riser-group]";

function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function corner(el: SVGRectElement): Spot {
  return { x: el.x.baseVal.value, y: el.y.baseVal.value };
}

/** A backbone part as drawn, without what a hover or an earlier glide added. */
function lineShape(el: Element): string {
  const copy = el.cloneNode(true) as Element;
  copy.removeAttribute("style");
  copy.classList.remove("is-traced");
  return copy.outerHTML;
}

function snap(svg: SVGSVGElement): Snap {
  const closets = new Map<string, Spot>();
  for (const el of svg.querySelectorAll<SVGRectElement>("rect[data-open-closet]")) {
    const id = el.getAttribute("data-open-closet")!;
    if (!closets.has(id)) closets.set(id, corner(el));
  }
  const labels = new Map<string, Spot>();
  for (const el of svg.querySelectorAll<SVGRectElement>("rect.rs-label-box[data-riser-group]")) labels.set(el.getAttribute("data-riser-group")!, corner(el));
  const groups = new Set([...svg.querySelectorAll("[data-riser-group]")].map((el) => el.getAttribute("data-riser-group")!));
  const lines = new Set([...svg.querySelectorAll("[data-riser-backbone]:not([data-riser-under])")].map(lineShape));
  return { sheet: svg.getAttribute("data-riser-sheet") ?? "", closets, labels, groups, lines };
}

function delta(from: Spot | undefined, to: Spot | undefined): Spot | null {
  if (!from || !to) return null;
  const x = from.x - to.x;
  const y = from.y - to.y;
  return Math.hypot(x, y) < 0.0005 ? null : { x, y };
}

/** Put each moved item back where it was, then let it slide home; a new branch or backbone fades in. True when anything moved. */
export function glideRiser(was: Snap, svg: SVGSVGElement): boolean {
  const now = snap(svg);
  if (now.sheet !== was.sheet || !now.sheet) return false;
  const closetMoves = new Map<string, Spot>();
  for (const [id, to] of now.closets) {
    const move = delta(was.closets.get(id), to);
    if (move) closetMoves.set(id, move);
  }
  const labelMoves = new Map<string, Spot>();
  for (const [key, to] of now.labels) {
    const move = delta(was.labels.get(key), to);
    if (move) labelMoves.set(key, move);
  }
  // Nothing he did not touch moved: draw it as it is, with no fades.
  if (closetMoves.size === 0 && labelMoves.size === 0) return false;
  const moving: { el: SVGElement; move: Spot }[] = [];
  const fading: SVGElement[] = [];
  for (const el of svg.querySelectorAll<SVGElement>(OWNED)) {
    const group = el.getAttribute("data-riser-group");
    if (group !== null) {
      const move = labelMoves.get(group);
      if (move) moving.push({ el, move });
      else if (!was.groups.has(group)) fading.push(el);
      continue;
    }
    const closet = el.getAttribute("data-riser-closet") ?? el.getAttribute("data-open-closet") ?? el.getAttribute("data-riser-under") ?? el.getAttribute("data-riser-pick");
    const move = closet ? closetMoves.get(closet) : undefined;
    if (move) moving.push({ el, move });
  }
  for (const el of svg.querySelectorAll<SVGElement>("[data-riser-backbone]:not([data-riser-under])")) if (!was.lines.has(lineShape(el))) fading.push(el);
  for (const { el, move } of moving) {
    el.style.transition = "none";
    el.style.transform = `translate(${move.x}px, ${move.y}px)`;
  }
  for (const el of fading) {
    el.style.transition = "none";
    el.style.opacity = "0";
  }
  void svg.getBoundingClientRect();
  requestAnimationFrame(() => {
    for (const { el } of moving) {
      el.style.transition = `transform ${GLIDE_MS}ms ease-out`;
      el.style.transform = "";
    }
    for (const el of fading) {
      el.style.transition = `opacity ${GLIDE_MS}ms ease-out`;
      el.style.opacity = "";
    }
  });
  return true;
}

/**
 * A glide under way: the page as it was before it began. The save's own repaint follows the edit's within a few
 * milliseconds and changes the page in place, dropping each item's glide; it starts again from the same place.
 */
let flying: { readonly was: Snap; readonly until: number } | null = null;

export function bindRiserGlide(): void {
  beforeSlotPatch("made", (parent) => {
    const svg = parent instanceof Element || parent instanceof DocumentFragment ? parent.querySelector<SVGSVGElement>("svg.riser-sheet") : null;
    if (!svg || reducedMotion()) return null;
    const fresh = snap(svg);
    const was = flying && performance.now() < flying.until && flying.was.sheet === fresh.sheet ? flying.was : fresh;
    return () => {
      const now = parent instanceof Element || parent instanceof DocumentFragment ? parent.querySelector<SVGSVGElement>("svg.riser-sheet") : null;
      if (!now) return;
      if (glideRiser(was, now)) flying = { was, until: performance.now() + GLIDE_MS };
      else if (was === fresh) flying = null;
    };
  });
}
