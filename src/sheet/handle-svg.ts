import type { Box } from "../document/shapes.ts";
import { KIT, kitFactor, kitFrame, padBasePx, padFactor } from "./handle-kit.ts";
import { clearBody, tileHits, type HitItem, type HitRect } from "./kit-tile.ts";
import { handleSize, type Handle } from "./handles.ts";
import { cursorForHandle } from "./handle-drag.ts";

/**
 * Paints the shared handle kit (handle-kit.ts) into a paper SVG: Survey's
 * dashed frame over a light blue wash, round corners, edge pills, the rotate
 * handle below the frame, and Visio's pin. Every size is a screen-pixel size turned into paper units, so
 * the camera leaves it the same on screen at every zoom.
 *
 * `own` writes the attributes that say who owns a grabber: a Shape
 * (`data-handle-shape`), the box around a pick (`data-handle-group`), or a
 * Device (`data-resize-handle`). The drag code reads only those.
 */
export type KitPaint = {
  handles: readonly Handle[];
  box: Box;
  px: number;
  zoom: number;
  own: (handle: Handle) => string;
  coarse?: boolean;
  /** Survey's dashed frame round the box. */
  frame?: boolean;
  /**
   * Survey's turned selection box (SVGSelectionOverlay `rotate(angle, cx, cy)`):
   * `box` and every handle are given upright, and the whole kit turns `deg`
   * about this point, in inches, so it lies over the turned Shape or Device.
   */
  turn?: KitTurn | null;
};

export type KitTurn = { readonly deg: number; readonly xIn: number; readonly yIn: number };

export function kitSvg(input: KitPaint): string {
  // Survey's zoom rule (handle-kit.ts `kitFactor`): what you see grows with
  // the square root of the zoom; the frame line stays 2 px; pads stay put.
  const fixed = (screenPx: number): number => handleSize(screenPx, input.zoom);
  const k = kitFactor(input.zoom);
  const u = (basePx: number): number => handleSize(basePx * k, input.zoom);
  const coarse = input.coarse ?? isCoarse();
  const box = input.handles.filter((handle) => isBoxHandle(handle));
  const rotate = input.handles.find((handle) => handle.shape === "rotate");
  const pin = input.handles.find((handle) => handle.shape === "pin");
  const at = (handle: Handle) => ({ x: handle.xIn * input.px, y: handle.yIn * input.px });
  // Survey's "never collide" rule (kit-tile.ts), in screen px: every pad
  // shrinks to the gap to its neighbours, never under the grabber you see,
  // and the pin steps out when it cannot fit.
  const z = Math.max(input.zoom, 0.01);
  const scr = (handle: Handle) => ({ x: handle.xIn * 96 * z, y: handle.yIn * 96 * z });
  // Survey's pad: the corner dot's for every box grabber, the rotate handle's own for it (handleHitPad.js).
  const base = padBasePx(coarse, KIT.cornerR * 2) * padFactor(input.zoom);
  const padOf = (handle: Handle): number => (handle.shape === "rotate" ? padBasePx(coarse, KIT.rotateR * 2) * padFactor(input.zoom) : base);
  // The pin stays out of the tiling: it is hidden and takes no presses until
  // the pointer rests on the rotate handle (pin-show.ts), and once shown it
  // paints last, on top, so it can sit on a corner as Visio's pin can.
  const items: HitItem[] = input.handles.filter((handle) => handle.shape !== "pin").map((handle) => ({ id: handle.id, ...scr(handle), ...visibleSize(handle, k), pad: padOf(handle) }));
  const pinPad = (coarse ? 28 : 16) * padFactor(input.zoom);
  const pinRects: HitRect[] = pin ? [{ id: pin.id, ...scr(pin), w: Math.max(pinPad, visibleSize(pin, k).visW), h: Math.max(pinPad, visibleSize(pin, k).visH) }] : [];
  const tiled = tileHits(items);
  // A small box keeps its body for moving it: the pads slide out past its edges (kit-tile.ts clearBody).
  const body = { x: input.box.xIn * 96 * z, y: input.box.yIn * 96 * z, w: input.box.widthIn * 96 * z, h: input.box.heightIn * 96 * z };
  const kept = (id: string) => input.handles.some((handle) => handle.id === id && (handle.shape === "pin" || handle.shape === "rotate"));
  const hit = new Map([...clearBody(tiled.rects, items, body, base, kept), ...pinRects].map((rect) => [rect.id, rect]));
  const deg = input.turn?.deg ?? 0;
  // Survey: each resize grabber's cursor points the way it pulls on screen, so it turns with the box.
  const cursor = (handle: Handle): string => (isBoxHandle(handle) ? ` style="cursor:${cursorForHandle(handle.id, deg).replaceAll('"', "&quot;")}"` : "");
  const padRect = (handle: Handle, cls: string, round: number): string => {
    const r = hit.get(handle.id);
    if (!r) return "";
    const p = at(handle);
    const w = fixed(r.w);
    const h = fixed(r.h);
    const x = p.x + fixed(r.dx ?? 0);
    const y = p.y + fixed(r.dy ?? 0);
    return `<rect class="handle-grab handle-pad kit-pad${cls}" ${input.own(handle)} x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) * round}"${cursor(handle)} />`;
  };
  const parts: string[] = [];
  const b = kitFrame(input.box);
  // Survey: every pick takes a light blue wash; a mark whose own line is its frame shows no dashes over it.
  parts.push(`<rect class="kit-wash" x="${b.xIn * input.px}" y="${b.yIn * input.px}" width="${b.widthIn * input.px}" height="${b.heightIn * input.px}" />`);
  if (input.frame) {
    parts.push(
      `<rect class="select-frame kit-frame" x="${b.xIn * input.px}" y="${b.yIn * input.px}" width="${b.widthIn * input.px}" height="${b.heightIn * input.px}" stroke-width="${fixed(2)}" stroke-dasharray="${fixed(4)} ${fixed(4)}" />`,
    );
  }
  // Pads first, so each grabber paints over its own pad and wins a direct hit.
  for (const handle of box) parts.push(padRect(handle, "", 0.25));
  for (const handle of box) parts.push(grabberSvg(handle, at(handle), u, `${input.own(handle)}${cursor(handle)}`));
  if (rotate) {
    const p = at(rotate);
    const icon = u(KIT.rotateIcon);
    // The way to the same spot above the frame (turn-side.ts).
    const flip = (b.yIn * 2 + b.heightIn - rotate.yIn * 2) * input.px;
    parts.push(
      `<g class="kit-rotate" data-flip="${flip}">` +
        padRect(rotate, " kit-rotate-pad", 0.5) +
        `<circle class="handle handle-rotate" ${input.own(rotate)} cx="${p.x}" cy="${p.y}" r="${u(KIT.rotateR)}" stroke-width="${u(KIT.ring)}" />` +
        `<g class="kit-rotate-icon-at"><svg class="kit-rotate-icon" x="${p.x - icon / 2}" y="${p.y - icon / 2}" width="${icon}" height="${icon}" viewBox="0 0 24 24"><path d="M22 12l-3 3-3-3M2 12l3-3 3 3M19.016 14v-1.95A7.05 7.05 0 0 0 8 6.22M16.016 17.845A7.05 7.05 0 0 1 5 12.015V10M5 10V9M19 15v-1"/></svg></g>` +
        `</g>`,
    );
  }
  if (pin && hit.has(pin.id)) {
    parts.push(pinSvg(pin, at(pin), u, input.own(pin), padRect(pin, " kit-pin-pad", 0.5)));
  }
  if (!input.turn || !deg) return parts.join("");
  return `<g class="kit-turn" data-kit-turn="${deg}" transform="rotate(${deg} ${input.turn.xIn * input.px} ${input.turn.yIn * input.px})">${parts.join("")}</g>`;
}

/** The turn of the kit round this element: 0 when it stands upright. */
export function kitTurnOf(node: Element | null | undefined): number {
  const deg = Number(node?.closest("[data-kit-turn]")?.getAttribute("data-kit-turn") ?? 0);
  return Number.isFinite(deg) ? deg : 0;
}

function isBoxHandle(handle: Handle): boolean {
  return handle.shape === "square" || handle.shape === "bar-h" || handle.shape === "bar-v";
}

/** What a grabber shows on screen, in px: the part of its hit area that never shrinks. */
export function visibleSize(handle: Handle, k: number): { visW: number; visH: number } {
  if (handle.shape === "bar-h") return { visW: KIT.pillLong * k, visH: KIT.pillShort * k };
  if (handle.shape === "bar-v") return { visW: KIT.pillShort * k, visH: KIT.pillLong * k };
  if (handle.shape === "rotate") return { visW: KIT.rotateR * 2 * k, visH: KIT.rotateR * 2 * k };
  if (handle.shape === "pin") return { visW: (KIT.pinR + 3) * 2 * k, visH: (KIT.pinR + 3) * 2 * k };
  return { visW: KIT.cornerR * 2 * k, visH: KIT.cornerR * 2 * k };
}

function grabberSvg(handle: Handle, p: { x: number; y: number }, u: (px: number) => number, own: string): string {
  const ring = u(KIT.ring);
  if (handle.shape === "square") {
    return `<circle class="handle handle-square kit-dot" ${own} cx="${p.x}" cy="${p.y}" r="${u(KIT.cornerR)}" stroke-width="${ring}" />`;
  }
  const w = u(handle.shape === "bar-h" ? KIT.pillLong : KIT.pillShort);
  const h = u(handle.shape === "bar-h" ? KIT.pillShort : KIT.pillLong);
  return `<rect class="handle handle-bar kit-pill" ${own} x="${p.x - w / 2}" y="${p.y - h / 2}" width="${w}" height="${h}" rx="${u(KIT.pillRx)}" stroke-width="${ring}" />`;
}

/**
 * Visio's pin: a ring with a dot and a cross through it. It stays hidden until
 * the pointer rests on the rotate handle, as in Visio (pin-show.ts). Its pad
 * is small on purpose, because the pin sits on the Shape's body and the body
 * is where a press moves the Shape.
 *
 * The outer `kit-pin-at` group carries the slide while the pin is dragged:
 * `.kit-pin` itself wears the CSS zoom scale, and a CSS transform beats an SVG
 * transform attribute, so a slide written on it never showed.
 */
function pinSvg(_handle: Handle, p: { x: number; y: number }, u: (px: number) => number, own: string, pad: string): string {
  const r = u(KIT.pinR);
  const arm = u(KIT.pinR + 3);
  return (
    `<g class="kit-pin-at"><g class="kit-pin">` +
    pad +
    `<path class="kit-pin-cross" d="M${p.x - arm} ${p.y}H${p.x + arm}M${p.x} ${p.y - arm}V${p.y + arm}" stroke-width="${u(1)}" />` +
    `<circle class="handle handle-pin" ${own} cx="${p.x}" cy="${p.y}" r="${r}" stroke-width="${u(1.5)}" />` +
    `<circle class="kit-pin-dot" cx="${p.x}" cy="${p.y}" r="${u(1.75)}" />` +
    `</g></g>`
  );
}


export function isCoarse(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}
