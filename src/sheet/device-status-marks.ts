import { SPOT_DOT_IN, SPOT_LEADER_IN, SPOT_REACH } from "../document/print-device-status.ts";
import { spotToConfirm, type Device } from "../document/device.ts";
import { STATUS_MARK, STATUS_WORDS, statusOf } from "../document/device-status.ts";

/**
 * A Device's status on the desk, as the PDF prints it (print-device-status.ts):
 * the mark at the symbol's top right, a demolition X, and a relocated
 * Device's old spot with a dashed leader. The figure's screen and dash are
 * CSS on `data-status` (draw.css). Positions are layout px from the mark's
 * center, so they zoom with the paper.
 */

type Placed = Device & { placement: Extract<Device["placement"], { kind: "placed" }> };

/** What changes the marks: part of the cached body's key. */
export function statusKey(device: Device, pxPerIn: number): string {
  if (!device.status) return "";
  const p = device.placement;
  const from = device.movedFrom && p.kind === "placed" ? `${Math.round((device.movedFrom.xIn - p.xIn) * pxPerIn)},${Math.round((device.movedFrom.yIn - p.yIn) * pxPerIn)}` : "";
  return `|s:${device.status}${from}`;
}

/** A symbol moved off its real spot: part of the cached body's key. */
export function spotKey(device: Device, pxPerIn: number): string {
  return device.spotAt ? `|o:${Math.round(device.spotAt.dxIn * pxPerIn * 10)},${Math.round(device.spotAt.dyIn * pxPerIn * 10)}` : "";
}

/** The real spot's dot and its leader to the symbol, as the PDF prints them (print-device-status.ts, `drawSpotLeader`). */
export function spotMarksHtml(device: Placed, pxPerIn: number): string {
  const at = device.spotAt;
  if (!at) return "";
  const dx = at.dxIn * pxPerIn;
  const dy = at.dyIn * pxPerIn;
  const length = Math.hypot(dx, dy);
  const reach = Math.min(device.placement.widthIn, device.placement.heightIn) * pxPerIn * SPOT_REACH;
  const r = Math.max(1.5, (SPOT_DOT_IN / 2) * pxPerIn);
  const line = length > reach ? `<line stroke-width="${Math.max(1, SPOT_LEADER_IN * pxPerIn).toFixed(2)}" x1="${dx.toFixed(1)}" y1="${dy.toFixed(1)}" x2="${((dx * reach) / length).toFixed(1)}" y2="${((dy * reach) / length).toFixed(1)}"/>` : "";
  return `<svg class="device-spot-leader" aria-hidden="true" width="1" height="1">${line}<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${r.toFixed(1)}"/></svg>`;
}

export function statusAttr(device: Device): string {
  return device.status ? ` data-status="${device.status}" title="${STATUS_WORDS[statusOf(device)]}"` : "";
}

/** The marks inside the Device's button; `ghost` is the figure's SVG for the old spot. */
export function statusMarksHtml(device: Placed, pxPerIn: number, ghost: string): string {
  const status = statusOf(device);
  if (status === "new") return "";
  const letter = STATUS_MARK[status];
  const mark = status === "remove" ? `<span class="device-status-x" aria-hidden="true"></span>` : `<span class="device-status-mark" aria-hidden="true">${letter}</span>`;
  const from = device.movedFrom;
  if (status !== "relocate" || !from) return mark;
  const dx = (from.xIn - device.placement.xIn) * pxPerIn;
  const dy = (from.yIn - device.placement.yIn) * pxPerIn;
  const length = Math.hypot(dx, dy);
  const gap = Math.max(device.placement.widthIn, device.placement.heightIn) * pxPerIn * 0.6;
  const old = `<span class="device-moved-from" aria-hidden="true" style="left:calc(50% + ${dx.toFixed(1)}px);top:calc(50% + ${dy.toFixed(1)}px)">${ghost}</span>`;
  if (length <= gap * 2) return `${mark}${old}`;
  const ux = -dx / length;
  const uy = -dy / length;
  const x0 = dx + ux * gap;
  const y0 = dy + uy * gap;
  const x1 = -ux * gap;
  const y1 = -uy * gap;
  const h = Math.max(4, gap * 0.4);
  const tip = `${x1.toFixed(1)},${y1.toFixed(1)} ${(x1 - ux * h - uy * h * 0.45).toFixed(1)},${(y1 - uy * h + ux * h * 0.45).toFixed(1)} ${(x1 - ux * h + uy * h * 0.45).toFixed(1)},${(y1 - uy * h - ux * h * 0.45).toFixed(1)}`;
  const leader = `<svg class="device-move-leader" aria-hidden="true" width="1" height="1"><line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"/><polygon points="${tip}"/></svg>`;
  return `${mark}${old}${leader}`;
}

/** A Device whose spot nobody has confirmed (device.ts `spot`): the "?" ring the PDF prints off the symbol's top left. */
export function spotMarkHtml(device: Device): string {
  const spot = spotToConfirm(device);
  return spot ? `<span class="device-status-mark device-spot-mark" aria-hidden="true" title="Spot: ${spot}">?</span>` : "";
}

/** The spot mark's part of the cached body's key. */
export function spotMarkKey(device: Device): string {
  const spot = spotToConfirm(device);
  return spot ? `|q:${spot}` : "";
}
