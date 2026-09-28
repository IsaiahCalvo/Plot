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

export type TagSide = "below" | "right" | "above" | "left" | "below-right" | "above-right" | "below-left" | "above-left" | "below-2" | "above-2";

type Rect = { left: number; top: number; right: number; bottom: number };

/** Nearest first: the four sides, then the corners, then a second row out. */
export const TAG_SIDES: readonly TagSide[] = [
  "below",
  "right",
  "above",
  "left",
  "below-right",
  "above-right",
  "below-left",
  "above-left",
  "below-2",
  "above-2",
];

/** The tag's screen size from the glyph's: about 40%, held between 8 and 11 px. */
export function tagPxFor(glyphPx: number): number {
  return Math.round(Math.min(11, Math.max(8, glyphPx * 0.4)) * 10) / 10;
}

/**
 * The tag's top-left corner, as a screen-px offset from the glyph's centre,
 * for a glyph `gw` x `gh` and a tag `w` x `h`.
 */
export function tagOffset(side: TagSide, gw: number, gh: number, w: number, h: number): { dx: number; dy: number } {
  const x = gw / 2;
  const y = gh / 2;
  switch (side) {
    case "below":
      return { dx: -w / 2, dy: y + 1 };
    case "right":
      return { dx: x + 2, dy: -h / 2 };
    case "above":
      return { dx: -w / 2, dy: -y - 1 - h };
    case "left":
      return { dx: -x - 2 - w, dy: -h / 2 };
    case "below-right":
      return { dx: x, dy: y };
    case "above-right":
      return { dx: x, dy: -y - h };
    case "below-left":
      return { dx: -x - w, dy: y };
    case "above-left":
      return { dx: -x - w, dy: -y - h };
    case "below-2":
      return { dx: -w / 2, dy: y + 1 + h };
    default:
      return { dx: -w / 2, dy: -y - 1 - 2 * h };
  }
}

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

export type TagPlacement = { side: TagSide; dx: number; dy: number };

/** Pure placement, so it is tested without a DOM. Rects are screen px. */
export function placeTags(input: readonly { glyph: Rect; w: number; h: number }[]): TagPlacement[] {
  const glyphs = input.map((item) => item.glyph);
  const placed: Rect[] = [];
  return input.map((item, index) => {
    const cx = (item.glyph.left + item.glyph.right) / 2;
    const cy = (item.glyph.top + item.glyph.bottom) / 2;
    const gw = item.glyph.right - item.glyph.left;
    const gh = item.glyph.bottom - item.glyph.top;
    let best: { place: TagPlacement; cost: number; rect: Rect } | null = null;
    for (const side of TAG_SIDES) {
      const { dx, dy } = tagOffset(side, gw, gh, item.w, item.h);
      const rect = { left: cx + dx, top: cy + dy, right: cx + dx + item.w, bottom: cy + dy + item.h };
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
        best = { place: { side, dx, dy }, cost, rect };
      }
      if (cost === 0) {
        break;
      }
    }
    placed.push(best!.rect);
    return best!.place;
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
    // A picked Device wears 8 px corner handles; its tag stands clear of them.
    const pad = mark.classList.contains("is-selected") ? 5 : 0;
    const glyph = { left: box.left - pad, top: box.top - pad, right: box.right + pad, bottom: box.bottom + pad };
    items.push({ mark, glyph, w, h, px });
  }
  items.sort((a, b) => a.glyph.top - b.glyph.top || a.glyph.left - b.glyph.left);
  const places = placeTags(items);
  items.forEach((item, index) => {
    const place = places[index];
    item.mark.style.setProperty("--tag-px", String(item.px));
    if (place) {
      item.mark.style.setProperty("--tag-dx", String(Math.round(place.dx * 10) / 10));
      item.mark.style.setProperty("--tag-dy", String(Math.round(place.dy * 10) / 10));
      item.mark.dataset.tagSide = place.side;
    }
  });
}
