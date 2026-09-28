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

type Point = { x: number; y: number };
type Segment = { a: Point; b: Point };

/** Does the segment pass through the rect? Sampled, which is plenty at tag scale. */
function crosses(seg: Segment, rect: Rect): boolean {
  for (let step = 0; step <= 12; step += 1) {
    const t = step / 12;
    const x = seg.a.x + (seg.b.x - seg.a.x) * t;
    const y = seg.a.y + (seg.b.y - seg.a.y) * t;
    if (x > rect.left && x < rect.right && y > rect.top && y < rect.bottom) {
      return true;
    }
  }
  return false;
}

/**
 * A tag pushed out past its Device's own sides carries a leader from the
 * glyph's edge to the nearest point of the tag, in the same screen px as dx, dy.
 */
export type TagLeader = { x1: number; y1: number; x2: number; y2: number };
export type TagPlacement = { side: TagSide | "out"; dx: number; dy: number; leader?: TagLeader };

/** Down first, as a lone tag reads, then round the compass. */
const OUT_DIRECTIONS = [90, 0, 270, 180, 45, 135, 315, 225, 67.5, 112.5, 22.5, 157.5, 292.5, 247.5, 337.5, 202.5];
const OUT_RINGS = 16;

function leaderFor(gw: number, gh: number, rect: Rect, cx: number, cy: number): TagLeader {
  const nx = Math.min(Math.max(cx, rect.left), rect.right) - cx;
  const ny = Math.min(Math.max(cy, rect.top), rect.bottom) - cy;
  const length = Math.hypot(nx, ny) || 1;
  const reach = Math.min(gw, gh) / 2 + 1;
  return { x1: (nx / length) * reach, y1: (ny / length) * reach, x2: nx, y2: ny };
}

/**
 * Pure placement, so it is tested without a DOM. Rects are screen px. Each tag
 * takes the first of its ten near sides that clears every glyph, every tag and
 * every leader already placed. When all ten are taken it walks outward ring by
 * ring and takes the nearest clear spot, with a thin leader back to its Device.
 */
export function placeTags(input: readonly { glyph: Rect; w: number; h: number }[]): TagPlacement[] {
  const glyphs = input.map((item) => item.glyph);
  const placed: Rect[] = [];
  const leaders: Segment[] = [];
  const costOf = (rect: Rect, index: number): number => {
    let cost = 0;
    glyphs.forEach((glyph, other) => {
      if (other !== index) {
        cost += overlap(rect, glyph);
      }
    });
    // Two tags that touch read as one word, so keep a 2px gap between them.
    const padded = { left: rect.left - 2, top: rect.top - 1, right: rect.right + 2, bottom: rect.bottom + 1 };
    for (const tag of placed) {
      cost += overlap(padded, tag) * 2;
    }
    for (const line of leaders) {
      cost += crosses(line, rect) ? 4 : 0;
    }
    return cost;
  };
  return input.map((item, index) => {
    const cx = (item.glyph.left + item.glyph.right) / 2;
    const cy = (item.glyph.top + item.glyph.bottom) / 2;
    const gw = item.glyph.right - item.glyph.left;
    const gh = item.glyph.bottom - item.glyph.top;
    const rectAt = (dx: number, dy: number): Rect => ({ left: cx + dx, top: cy + dy, right: cx + dx + item.w, bottom: cy + dy + item.h });
    let best: { place: TagPlacement; cost: number; rect: Rect } | null = null;
    for (const side of TAG_SIDES) {
      const { dx, dy } = tagOffset(side, gw, gh, item.w, item.h);
      const rect = rectAt(dx, dy);
      const cost = costOf(rect, index);
      if (!best || cost < best.cost) {
        best = { place: { side, dx, dy }, cost, rect };
      }
      if (cost === 0) {
        break;
      }
    }
    // Rings out from the glyph, one tag height apart, until a spot is clear.
    const base = Math.max(gw, gh) / 2 + item.h * 1.5;
    for (let ring = 0; best && best.cost > 0 && ring < OUT_RINGS; ring += 1) {
      const radius = base + ring * item.h;
      for (const degrees of OUT_DIRECTIONS) {
        const angle = (degrees * Math.PI) / 180;
        const cos = Math.cos(angle);
        // Push wide tags out sideways by half their width so the gap stays even.
        const dx = cos * (radius + (item.w / 2) * Math.abs(cos)) - item.w / 2;
        const dy = Math.sin(angle) * radius - item.h / 2;
        const rect = rectAt(dx, dy);
        const cost = costOf(rect, index);
        if (cost < best.cost) {
          best = { place: { side: "out", dx, dy, leader: leaderFor(gw, gh, rect, cx, cy) }, cost, rect };
          if (cost === 0) {
            break;
          }
        }
      }
    }
    placed.push(best!.rect);
    const leader = best!.place.leader;
    if (leader) {
      leaders.push({ a: { x: cx + leader.x1, y: cy + leader.y1 }, b: { x: cx + leader.x2, y: cy + leader.y2 } });
    }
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
    drawLeader(item.mark, place?.leader);
  });
}

const round = (value: number): string => String(Math.round(value * 10) / 10);

/** A 1 px screen line from the glyph's edge to its pushed-away tag, or none. */
function drawLeader(mark: HTMLElement, leader: TagLeader | undefined): void {
  let line = mark.querySelector<HTMLElement>(":scope > .device-leader");
  if (!leader) {
    line?.remove();
    return;
  }
  if (!line) {
    line = document.createElement("span");
    line.className = "device-leader";
    line.setAttribute("aria-hidden", "true");
    mark.prepend(line);
  }
  const dx = leader.x2 - leader.x1;
  const dy = leader.y2 - leader.y1;
  line.style.setProperty("--lead-x", round(leader.x1));
  line.style.setProperty("--lead-y", round(leader.y1));
  line.style.setProperty("--lead-len", round(Math.hypot(dx, dy)));
  line.style.setProperty("--lead-deg", `${round((Math.atan2(dy, dx) * 180) / Math.PI)}deg`);
}
