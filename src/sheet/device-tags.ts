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

/** How far a picked Device's frame, plus half a handle, stands out from its glyph, in screen px. */
const PICKED_FRAME_PX = 12;

/** Layout px per paper inch on the desk (PX_PER_IN): the tag layout's unit. */
export const TAG_LAYOUT_PX_PER_IN = 96;

/**
 * A tag on screen is its paper size at the current zoom, so the desk shows what
 * prints; zoomed far out it holds at 8 px so it still reads.
 */
export function screenTagPx(sizePt: number, screenPxPerIn: number): number {
  return Math.round(Math.max(8, (sizePt / 72) * screenPxPerIn) * 10) / 10;
}

/**
 * Critique 4, finding 6: below this many screen px a paper-size tag cannot be
 * read. There the desk draws the symbols only, as a page view does, instead
 * of blowing tags up past their paper size so they pile on each other and on
 * the symbols. Hover and a pick still show one Device's tag.
 */
export const TAG_READABLE_PX = 6;

/** The tag's screen size: paper-true once it can be read, else the floor for hover and pick. */
export function shownTagPx(sizePt: number, screenPxPerIn: number): { px: number; readable: boolean } {
  const paper = (sizePt / 72) * screenPxPerIn;
  return paper >= TAG_READABLE_PX ? { px: Math.round(paper * 10) / 10, readable: true } : { px: screenTagPx(sizePt, screenPxPerIn), readable: false };
}

/** The tag's screen size from the glyph's: about 40%, held between 8 and 11 px. */
export function tagPxFor(glyphPx: number): number {
  return Math.round(Math.min(11, Math.max(8, glyphPx * 0.4)) * 10) / 10;
}

/**
 * The tag's top-left corner, as a screen-px offset from the glyph's center,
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
export type Segment = { a: Point; b: Point };

/** Does the segment enter the rect at all? Exact (Liang-Barsky), for long Walls. */
export function segmentHitsRect(seg: Segment, rect: Rect): boolean {
  const dx = seg.b.x - seg.a.x;
  const dy = seg.b.y - seg.a.y;
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, seg.a.x - rect.left],
    [dx, rect.right - seg.a.x],
    [-dy, seg.a.y - rect.top],
    [dy, rect.bottom - seg.a.y],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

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
export function placeTags(
  input: readonly { glyph: Rect; w: number; h: number }[],
  /** Drawn lines a tag should not sit on: Walls, Shapes, Dimensions. Same units. */
  obstacles: readonly Segment[] = [],
  /** Clearance kept round a tag from those lines (the halo plus half a Wall). */
  clearance = 0,
  /**
   * The Viewport's clear box, same units. A tag the frame would cut is worse
   * than any overlap, so a Device held at the frame's edge reads its whole
   * tag on the inside (owner's comment: "WAP-" cut off at the edge).
   */
  bounds?: Rect,
): TagPlacement[] {
  const glyphs = input.map((item) => item.glyph);
  const placed: Rect[] = [];
  const leaders: Segment[] = [];
  const costOf = (rect: Rect, index: number): number => {
    let cost = 0;
    if (bounds && (rect.left < bounds.left || rect.top < bounds.top || rect.right > bounds.right || rect.bottom > bounds.bottom)) {
      const inside = overlap(rect, bounds);
      const area = (rect.right - rect.left) * (rect.bottom - rect.top);
      cost += (area - inside) * 50 + area * 10;
    }
    if (obstacles.length > 0) {
      const area = (rect.right - rect.left) * (rect.bottom - rect.top);
      const grown = { left: rect.left - clearance, top: rect.top - clearance, right: rect.right + clearance, bottom: rect.bottom + clearance };
      for (const line of obstacles) {
        // A tag cut by a Wall is nearly as bad as a tag on a tag.
        cost += segmentHitsRect(line, grown) ? area * 0.6 : 0;
      }
    }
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

/** One Device's tag as the paper lays it out (print-devices.ts), in inches from its center. */
export type PaperTag = {
  readonly box: { left: number; top: number; right: number; bottom: number };
  /** The printed tag size in points; the screen shows it paper-true, never under 8 px. */
  readonly sizePt?: number;
  /** A split bubble's diameter on paper (tag-bubble.ts); absent for a plain name tag. */
  readonly bubbleIn?: number;
  readonly leader?: { x1: number; y1: number; x2: number; y2: number };
};

/**
 * Puts every tag under `root` where the paper puts it. The side is worked out
 * once, in paper inches, from the Devices and the drawn lines (print-devices.ts
 * `printedTags`), so the screen at any zoom, with or without a selection, and
 * the issued PDF all agree. The screen only sizes the text: the tag is pinned
 * at its point nearest the Device and grows away from it.
 */
export function layoutDeviceTags(root: ParentNode, tags: ReadonlyMap<string, PaperTag>): void {
  const shown: ScreenTag[] = [];
  for (const layer of root.querySelectorAll<HTMLElement>(".device-layer")) {
    layoutLayer(layer, tags, shown);
  }
  // Too small to read: symbols only (no half-hidden tags). Readable: the paper
  // layout, which never overlaps, with the crowd check kept as a safety net.
  const crowded = hideCrowdedTags(shown.filter((item) => item.readable).map((item) => ({ rect: item.rect, first: item.first })));
  let next = 0;
  for (const item of shown) {
    const hidden = item.readable ? crowded[next++]! : true;
    if (hidden !== item.mark.hasAttribute("data-tag-hidden")) {
      item.mark.toggleAttribute("data-tag-hidden", hidden);
    }
  }
}

/** The mark's tag: its last child, as device-layer.ts writes it. */
function labelOf(mark: HTMLElement): HTMLElement | null {
  const last = mark.lastElementChild;
  return last instanceof HTMLElement && last.classList.contains("device-label") ? last : mark.querySelector<HTMLElement>(".device-label");
}

/** A tag's 10 px layout size depends only on its words, so each is measured once. */
const labelSizes = new Map<string, { w: number; h: number }>();

/** Write a custom property only when it changes, so an unchanged tag costs no style work. */
function setVar(el: HTMLElement, name: string, value: string): void {
  if (el.style.getPropertyValue(name) !== value) {
    el.style.setProperty(name, value);
  }
}

function zoomVar(el: Element, selector: string, name: string): number {
  const host = el.closest<HTMLElement>(selector);
  return (host && Number.parseFloat(host.style.getPropertyValue(name))) || 1;
}

/**
 * One layer's tags. Every Device in a layer shares one camera, so the screen
 * scale comes from the camera and the rest is arithmetic from each mark's
 * paper position: 500 Devices used to force 500 box reads (critique 5, finding 3).
 */
function layoutLayer(layer: HTMLElement, tags: ReadonlyMap<string, PaperTag>, shown: ScreenTag[]): void {
  const marks = [...layer.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el.classList.contains("device-mark"));
  if (marks.length === 0) return;
  // Only a tag's words are read from the page, and only the first time they
  // show; everything else is arithmetic, so a patch never forces a layout.
  for (const mark of marks) {
    const label = labelOf(mark);
    const text = label?.textContent ?? "";
    if (label && !label.dataset.bubblePx && !labelSizes.has(text) && label.offsetWidth > 0) {
      labelSizes.set(text, { w: label.offsetWidth, h: label.offsetHeight });
    }
  }
  // Screen px per layout px: the paper's zoom times the plan's, as the desk
  // paints them (--desk-zoom, --plan-zoom). The glyph floor is 11 screen px (draw.css --floor).
  const s = zoomVar(layer, "[data-desk]", "--desk-zoom") * zoomVar(layer, "[data-viewport-world]", "--plan-zoom");
  const floor = 11;
  const k = s * TAG_LAYOUT_PX_PER_IN;
  for (const mark of marks) {
    const label = labelOf(mark);
    const tag = tags.get(mark.dataset.deviceId ?? "");
    const widthIn = Number(mark.dataset.widthIn);
    const heightIn = Number(mark.dataset.heightIn) || widthIn;
    // A tag hidden at this zoom has no size to read yet. Lay it out from an
    // estimate anyway, so when a pick or hover shows it, it stands on its
    // paper side (inside the frame at the Viewport's edge), not the default.
    const words = label?.textContent ?? "";
    // A bubble's layout size is written on it; it is never measured (tag-bubble.ts).
    const bubblePx = Number(label?.dataset.bubblePx);
    const size = bubblePx > 0 ? { w: bubblePx, h: bubblePx } : labelSizes.get(words) ?? { w: words.length * 6.4 + 2, h: 12 };
    if (!label || !tag || !(widthIn > 0)) continue;
    const gw = Math.max(widthIn * k, floor);
    const gh = Math.max(heightIn * k, floor);
    const shownPx = tag.sizePt ? shownTagPx(tag.sizePt, k) : { px: tagPxFor(Math.min(gw, gh)), readable: true };
    const px = shownPx.px;
    // Where the glyph paints bigger than paper (the floor), push the tag out by the difference.
    // A picked Device's frame and handles stand outside its glyph (select-ui.ts
    // deviceFrameBox), so its tag steps out past them instead of under them.
    const first = mark.classList.contains("is-selected");
    const picked = first ? PICKED_FRAME_PX + Math.max(0, (20 - Math.min(gw, gh)) / 2) : 0;
    // A tag out on a leader already stands clear of the frame: it stays on its paper spot.
    const growX = tag.leader ? 0 : Math.max(picked, gw / 2 - (widthIn / 2) * k);
    const growY = tag.leader ? 0 : Math.max(picked, gh / 2 - (heightIn / 2) * k);
    // The 10 px layout size, before the scale that sets the tag's screen size.
    const w = (size.w * px) / 10;
    const h = (size.h * px) / 10;
    const b = tag.box;
    const ax = Math.min(Math.max(0, b.left), b.right);
    const ay = Math.min(Math.max(0, b.top), b.bottom);
    const fx = b.right > b.left ? (ax - b.left) / (b.right - b.left) : 0.5;
    const fy = b.bottom > b.top ? (ay - b.top) / (b.bottom - b.top) : 0.5;
    const sx = ax * k + (Math.abs(ax) >= widthIn / 2 - 1e-6 ? Math.sign(ax) * growX : 0);
    const sy = ay * k + (Math.abs(ay) >= heightIn / 2 - 1e-6 ? Math.sign(ay) * growY : 0);
    const dx = Math.round((sx - fx * w) * 10) / 10;
    const dy = Math.round((sy - fy * h) * 10) / 10;
    // On the label, not the mark: a mark's custom property restyles its whole figure too.
    setVar(label, "--tag-px", String(px));
    setVar(label, "--tag-dx", String(dx));
    setVar(label, "--tag-dy", String(dy));
    const side = tag.leader ? "out" : "paper";
    if (mark.dataset.tagSide !== side) mark.dataset.tagSide = side;
    // A bubble's leader stops at its ring, not at its box's corner.
    const end = tag.leader && tag.bubbleIn ? { x2: tag.leader.x2 * k, y2: tag.leader.y2 * k } : { x2: sx, y2: sy };
    drawLeader(mark, tag.leader ? { x1: tag.leader.x1 * k, y1: tag.leader.y1 * k, ...end } : undefined);
    // In the layer's own screen-px frame: the crowd check only compares tags with each other.
    const left = (Number.parseFloat(mark.style.left) || 0) * s + dx;
    const top = (Number.parseFloat(mark.style.top) || 0) * s + dy;
    shown.push({ mark, rect: { left, top, right: left + w, bottom: top + h }, first, readable: shownPx.readable });
  }
}

type ScreenTag = { mark: HTMLElement; rect: Rect; first: boolean; readable: boolean };

/**
 * On screen only. The paper lays tags out at print size, but the screen holds
 * them at 8 to 11 px, so zoomed far out a stack of Cameras prints its tags over
 * each other. Here a tag that would land on a tag already shown is hidden until
 * the zoom gives it room; the selected Device's tag is placed first, so it always
 * shows. Hover and selection bring a hidden tag back (draw.css). The PDF does
 * not run this.
 */
export function hideCrowdedTags(tags: readonly { rect: Rect; first: boolean }[]): boolean[] {
  const order = tags.map((_, index) => index).sort((a, b) => Number(tags[b]!.first) - Number(tags[a]!.first));
  const kept: Rect[] = [];
  const hidden = tags.map(() => false);
  for (const index of order) {
    const rect = tags[index]!.rect;
    // One pixel of air: two tags that touch read as one word.
    const padded = { left: rect.left - 1, top: rect.top - 1, right: rect.right + 1, bottom: rect.bottom + 1 };
    if (kept.some((other) => overlap(padded, other) > 0)) {
      hidden[index] = true;
    } else {
      kept.push(rect);
    }
  }
  return hidden;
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
  setVar(line, "--lead-x", round(leader.x1));
  setVar(line, "--lead-y", round(leader.y1));
  setVar(line, "--lead-len", round(Math.hypot(dx, dy)));
  setVar(line, "--lead-deg", `${round((Math.atan2(dy, dx) * 180) / Math.PI)}deg`);
}
