import type { HandleId } from "./handles.ts";

type Box = { xIn: number; yIn: number; widthIn: number; heightIn: number };

/**
 * A resized box on the paper, held to its least size and to the paper with the far side still.
 * Clamping the size and then the place let the box slide: at the paper's edge, or dragged past
 * its far side, the pinned side walked with the pointer.
 *
 * Survey's rule (resizeMinimum.js, after Acrobat, Figma and Drawboard): a grabber dragged through
 * the far side passes through, and the box keeps growing on the other side of the pin. It never
 * gets smaller than `least` on the way, and what is in it stays the right way round.
 */
export function holdFarSide(handle: HandleId, start: Box, next: Box, paper: { widthIn: number; heightIn: number }, centered: boolean, least: { widthIn: number; heightIn: number }): Box {
  const axis = (from: number, size: number, to: number, toSize: number, min: number, max: number, low: boolean, high: boolean): { at: number; size: number } => {
    if (!low && !high) return { at: from, size };
    if (centered) {
      const mid = from + size / 2;
      const half = Math.min(Math.max(toSize, min) / 2, mid, max - mid);
      return { at: mid - half, size: half * 2 };
    }
    const pin = low ? from + size : from;
    const tiny = 1e-9;
    // Which side of the pin the resized box lies on now.
    const wantsBelow = low ? to < pin - tiny : to + toSize <= pin + tiny;
    // No room for the least size on that side of the pin (the paper ends there): it takes the other.
    const below = wantsBelow ? pin >= min || max - pin < min : !(max - pin >= min || pin < min);
    const want = Math.max(toSize, min);
    if (below) {
      const length = Math.min(want, pin);
      return { at: pin - length, size: length };
    }
    const length = Math.min(want, max - pin);
    return { at: pin, size: length };
  };
  const x = axis(start.xIn, start.widthIn, next.xIn, next.widthIn, least.widthIn, paper.widthIn, handle.endsWith("l"), handle.endsWith("r"));
  const y = axis(start.yIn, start.heightIn, next.yIn, next.heightIn, least.heightIn, paper.heightIn, handle === "tl" || handle === "tr" || handle === "mt", handle === "bl" || handle === "br" || handle === "mb");
  return { xIn: x.at, yIn: y.at, widthIn: x.size, heightIn: y.size };
}
