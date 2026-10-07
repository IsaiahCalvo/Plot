import type { Box } from "../document/shapes.ts";
import { hitPadPx, KIT, kitFactor, padFactor } from "./handle-kit.ts";
import { handleSize, type Handle } from "./handles.ts";

/**
 * Paints the shared handle kit (handle-kit.ts) into a paper SVG: Survey's
 * dashed frame, round corners, edge pills, the rotate handle on its stem, and
 * Visio's pin. Every size is a screen-pixel size turned into paper units, so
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
};

export function kitSvg(input: KitPaint): string {
  // Survey's zoom rule (handle-kit.ts `kitFactor`): what you see grows with
  // the square root of the zoom; the frame line stays 2 px; pads stay put.
  const fixed = (screenPx: number): number => handleSize(screenPx, input.zoom);
  const k = kitFactor(input.zoom);
  const u = (basePx: number): number => handleSize(basePx * k, input.zoom);
  const coarse = input.coarse ?? isCoarse();
  const box = input.handles.filter((handle) => isBoxHandle(handle));
  const spacing = neighborPx(input.box, input.zoom, box.some((handle) => handle.shape === "bar-h"));
  const pad = padPx({ coarse, neighborPx: spacing, minPx: KIT.cornerR * 2 * k, zoom: input.zoom });
  const rotate = input.handles.find((handle) => handle.shape === "rotate");
  const pin = input.handles.find((handle) => handle.shape === "pin");
  const at = (handle: Handle) => ({ x: handle.xIn * input.px, y: handle.yIn * input.px });
  const parts: string[] = [];
  if (input.frame) {
    const b = input.box;
    parts.push(
      `<rect class="select-frame kit-frame" x="${b.xIn * input.px}" y="${b.yIn * input.px}" width="${b.widthIn * input.px}" height="${b.heightIn * input.px}" stroke-width="${fixed(2)}" stroke-dasharray="${fixed(4)} ${fixed(4)}" />`,
    );
  }
  if (rotate) {
    const top = at(rotate);
    const stemFrom = (input.box.yIn) * input.px;
    parts.push(`<line class="kit-stem" x1="${top.x}" y1="${stemFrom}" x2="${top.x}" y2="${top.y}" stroke-width="${u(1)}" />`);
  }
  // Pads first, so each grabber paints over its own pad and wins a direct hit.
  for (const handle of box) {
    const p = at(handle);
    const s = fixed(pad);
    parts.push(`<rect class="handle-grab handle-pad kit-pad" ${input.own(handle)} x="${p.x - s / 2}" y="${p.y - s / 2}" width="${s}" height="${s}" rx="${s / 4}" />`);
  }
  for (const handle of box) {
    parts.push(grabberSvg(handle, at(handle), u, input.own(handle)));
  }
  if (rotate) {
    const p = at(rotate);
    const s = fixed(padPx({ coarse, neighborPx: undefined, minPx: KIT.rotateR * 2 * k, zoom: input.zoom }));
    const icon = u(KIT.rotateIcon);
    parts.push(
      `<g class="kit-rotate">` +
        `<rect class="handle-grab handle-pad kit-pad kit-rotate-pad" ${input.own(rotate)} x="${p.x - s / 2}" y="${p.y - s / 2}" width="${s}" height="${s}" rx="${s / 2}" />` +
        `<circle class="handle handle-rotate" ${input.own(rotate)} cx="${p.x}" cy="${p.y}" r="${u(KIT.rotateR)}" stroke-width="${u(KIT.ring)}" />` +
        `<svg class="kit-rotate-icon" x="${p.x - icon / 2}" y="${p.y - icon / 2}" width="${icon}" height="${icon}" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>` +
        `</g>`,
    );
  }
  if (pin) {
    parts.push(pinSvg(pin, at(pin), u, input.own(pin), fixed((coarse ? 28 : 16) * padFactor(input.zoom))));
  }
  return parts.join("");
}

function isBoxHandle(handle: Handle): boolean {
  return handle.shape === "square" || handle.shape === "bar-h" || handle.shape === "bar-v";
}

/** Survey's crowding rule: pads shrink to the gap to the nearest other grabber. */
function neighborPx(box: Box, zoom: number, edges: boolean): number {
  const short = Math.min(box.widthIn, box.heightIn) * 96 * Math.max(zoom, 0.01);
  return edges ? short / 2 : short;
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
 * Visio's pin: a ring with a dot and a cross through it. Its pad is small on
 * purpose, because the pin sits on the Shape's body and the body is where a
 * press moves the Shape.
 */
function pinSvg(handle: Handle, p: { x: number; y: number }, u: (px: number) => number, own: string, s: number): string {
  const r = u(KIT.pinR);
  const arm = u(KIT.pinR + 3);
  return (
    `<g class="kit-pin">` +
    `<rect class="handle-grab handle-pad kit-pad kit-pin-pad" ${own} x="${p.x - s / 2}" y="${p.y - s / 2}" width="${s}" height="${s}" rx="${s / 2}" />` +
    `<path class="kit-pin-cross" d="M${p.x - arm} ${p.y}H${p.x + arm}M${p.x} ${p.y - arm}V${p.y + arm}" stroke-width="${u(1)}" />` +
    `<circle class="handle handle-pin" ${own} cx="${p.x}" cy="${p.y}" r="${r}" stroke-width="${u(1.5)}" />` +
    `<circle class="kit-pin-dot" cx="${p.x}" cy="${p.y}" r="${u(1.75)}" />` +
    `</g>`
  );
}

/** Survey's hit pad (handleHitPad.js) at this zoom: 32 or 44 px, shrunk to tile, never under the dot. */
function padPx(input: { coarse: boolean; neighborPx?: number; minPx: number; zoom: number }): number {
  const base = hitPadPx({ coarse: input.coarse, neighborPx: input.neighborPx, minPx: input.minPx });
  return Math.max(input.minPx, base * padFactor(input.zoom));
}

export function isCoarse(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}
