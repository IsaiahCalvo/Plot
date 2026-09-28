/**
 * Device tag layout (critique 2026-09-28, section 5): a tag is smaller than
 * its Device, and two Devices dropped close together must not print their tags
 * over each other. Each tag tries below, then right, then above, then left,
 * and takes the first side that clears every glyph and every tag already
 * placed. If none is clear it takes the side that overlaps least.
 *
 * The work is in screen pixels, because tags are held at a screen size while
 * the paper zooms, so the answer changes with zoom and the desk reruns this
 * after every zoom.
 */

export type TagSide = "below" | "right" | "above" | "left";

type Rect = { left: number; top: number; right: number; bottom: number };

const SIDES: readonly TagSide[] = ["below", "right", "above", "left"];

/** The tag's screen size from the glyph's: about 40%, held between 7 and 11 px. */
export function tagPxFor(glyphPx: number): number {
  return Math.round(Math.min(11, Math.max(7, glyphPx * 0.4)) * 10) / 10;
}

/** Where a tag of this size sits for a glyph box, on one side. Screen px. */
export function tagRect(glyph: Rect, side: TagSide, w: number, h: number): Rect {
  const cx = (glyph.left + glyph.right) / 2;
  const cy = (glyph.top + glyph.bottom) / 2;
  if (side === "below") {
    return { left: cx - w / 2, right: cx + w / 2, top: glyph.bottom + 1, bottom: glyph.bottom + 1 + h };
  }
  if (side === "above") {
    return { left: cx - w / 2, right: cx + w / 2, top: glyph.top - 1 - h, bottom: glyph.top - 1 };
  }
  if (side === "right") {
    return { left: glyph.right + 2, right: glyph.right + 2 + w, top: cy - h / 2, bottom: cy + h / 2 };
  }
  return { left: glyph.left - 2 - w, right: glyph.left - 2, top: cy - h / 2, bottom: cy + h / 2 };
}

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Pure placement, so it is tested without a DOM. */
export function placeTags(input: readonly { glyph: Rect; w: number; h: number }[]): TagSide[] {
  const glyphs = input.map((item) => item.glyph);
  const placed: Rect[] = [];
  return input.map((item, index) => {
    let best: { side: TagSide; cost: number; rect: Rect } | null = null;
    for (const side of SIDES) {
      const rect = tagRect(item.glyph, side, item.w, item.h);
      let cost = 0;
      glyphs.forEach((glyph, other) => {
        if (other !== index) {
          cost += overlap(rect, glyph);
        }
      });
      for (const tag of placed) {
        cost += overlap(rect, tag) * 2;
      }
      if (!best || cost < best.cost) {
        best = { side, cost, rect };
      }
      if (cost === 0) {
        break;
      }
    }
    placed.push(best!.rect);
    return best!.side;
  });
}

/** Measure every Device mark under `root` and give each tag its size and side. */
export function layoutDeviceTags(root: ParentNode): void {
  const marks = [...root.querySelectorAll<HTMLElement>(".device-layer .device-mark")];
  const items: { mark: HTMLElement; glyph: Rect; w: number; h: number; px: number }[] = [];
  for (const mark of marks) {
    const label = mark.querySelector<HTMLElement>(".device-label");
    const box = mark.getBoundingClientRect();
    if (!label || box.width <= 0) {
      continue;
    }
    const px = tagPxFor(Math.min(box.width, box.height));
    // offsetWidth is the 10 px layout size, before the scale that sets the
    // tag's screen size, so this is the size it will paint at.
    const w = (label.offsetWidth * px) / 10;
    const h = (label.offsetHeight * px) / 10;
    items.push({ mark, glyph: { left: box.left, top: box.top, right: box.right, bottom: box.bottom }, w, h, px });
  }
  items.sort((a, b) => a.glyph.top - b.glyph.top || a.glyph.left - b.glyph.left);
  const sides = placeTags(items);
  items.forEach((item, index) => {
    item.mark.style.setProperty("--tag-px", String(item.px));
    item.mark.dataset.tagSide = sides[index] ?? "below";
  });
}
