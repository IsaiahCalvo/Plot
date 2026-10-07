/**
 * The flight of Title block Expand (title-block-expand.ts): a picture of the
 * title block lifts off the Sheet, turns level and grows into the card, and
 * flies back the same way on the way out. It is a copy with no hooks (the
 * "flyer"); the real fields wait, hidden, in the card until it lands, so the
 * last frame of the flight is the card's first, pixel for pixel.
 *
 * Every pose is one transform list of the same shape, so the browser blends
 * each part on its own: the turn stays a turn about the middle, and the size
 * and place move straight.
 */

/** Where a title block sits on screen, relative to the Expand host's corner. */
export interface Pose {
  /** Its middle, host px. */
  readonly cx: number;
  readonly cy: number;
  /** Its turn, degrees. The Sheet's vertical strip reads bottom to top (-90). */
  readonly rot: number;
  /** Screen px per layout px of `.tb-inner`. */
  readonly scale: number;
}

/** How much of the flyer the card's scroll window hides, in the flyer's own px. */
export interface Inset {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const NO_INSET: Inset = { top: 0, right: 0, bottom: 0, left: 0 };

export interface BoxLike {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const r = (value: number): number => Math.round(value * 1000) / 1000;

/** The transform that puts a `w` by `h` box, origin at its corner, at `pose`. */
export function poseTransform(pose: Pose, w: number, h: number): string {
  return `translate(${r(pose.cx)}px, ${r(pose.cy)}px) rotate(${r(pose.rot)}deg) scale(${r(pose.scale)}) translate(${r(-w / 2)}px, ${r(-h / 2)}px)`;
}

export function insetCss(inset: Inset): string {
  return `inset(${r(inset.top)}px ${r(inset.right)}px ${r(inset.bottom)}px ${r(inset.left)}px)`;
}

/** The turn in a computed `transform` ("none" or a 2D matrix), to the nearest degree. */
export function turnOf(transform: string): number {
  const match = /^matrix\(([^,]+),\s*([^,]+),/.exec(transform.trim());
  if (!match) return 0;
  return Math.round((Math.atan2(Number(match[2]), Number(match[1])) * 180) / Math.PI);
}

/**
 * The pose of a painted title block from its screen box and its turn. Turned a
 * quarter, its long side is the box's height; level, its width.
 */
export function poseOfBox(box: BoxLike, rot: number, layoutWidth: number, origin: { left: number; top: number }): Pose {
  const quarter = Math.abs(Math.round(rot / 90)) % 2 === 1;
  const long = quarter ? box.height : box.width;
  return {
    cx: box.left + box.width / 2 - origin.left,
    cy: box.top + box.height / 2 - origin.top,
    rot,
    scale: layoutWidth > 0 ? long / layoutWidth : 1,
  };
}

/**
 * What a scroll window (`clip`) hides of a level box drawn at `box` with
 * `scale`, in the box's own px, so a clip-path on the flyer matches the card.
 */
export function insetFor(box: BoxLike, clip: BoxLike, scale: number): Inset {
  const s = scale > 0 ? scale : 1;
  return {
    top: Math.max(0, (clip.top - box.top) / s),
    left: Math.max(0, (clip.left - box.left) / s),
    bottom: Math.max(0, (box.top + box.height - (clip.top + clip.height)) / s),
    right: Math.max(0, (box.left + box.width - (clip.left + clip.width)) / s),
  };
}

/**
 * The smallest scale the card shows the copy at: its smallest field words
 * (12.9 pt in the copy, 17.2 px at full size) read at 12 px or more.
 */
export const EXPAND_MIN_SCALE = 0.72;

/** How the copy lays out its cells: one strip, two rows, or one box under the next (title-block-expand-view.ts `fitFlow`). */
export type ExpandFlow = "row" | "two" | "stack";
export const EXPAND_FLOWS: readonly ExpandFlow[] = ["row", "two", "stack"];

/** The scale the card shows the title block at: as big as fits across, between `min` and `max`. */
export function expandScale(available: number, layoutWidth: number, min = 0.75, max = 1): number {
  if (!(available > 0) || !(layoutWidth > 0)) return min;
  return Math.min(max, Math.max(min, available / layoutWidth));
}

/** The flight's length from `--dur-expand`, so reduced motion makes it 0 (tokens.css). */
export function expandDuration(root: Element = document.documentElement): number {
  const raw = getComputedStyle(root).getPropertyValue("--dur-expand").trim();
  const ms = raw.endsWith("ms") ? Number.parseFloat(raw) : Number.parseFloat(raw) * 1000;
  const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return calm || !Number.isFinite(ms) ? 0 : ms;
}

export const EXPAND_EASE = "cubic-bezier(0.2, 0, 0, 1)";

/** Fly `flyer` between two poses and windows; resolves when it lands (or at once with no time). */
export function fly(flyer: HTMLElement, from: { pose: Pose; inset: Inset }, to: { pose: Pose; inset: Inset }, ms: number, fade: "in" | "out" | null = null): Promise<void> {
  const w = flyer.offsetWidth;
  const h = flyer.offsetHeight;
  const frames: Keyframe[] = [
    { transform: poseTransform(from.pose, w, h), clipPath: insetCss(from.inset) },
    { transform: poseTransform(to.pose, w, h), clipPath: insetCss(to.inset) },
  ];
  // A copy laid out in rows is not the Sheet's strip: it grows in over the strip as it lifts, and fades as it lands back.
  if (fade === "in") {
    frames[0]!.opacity = 0;
    frames.splice(1, 0, { opacity: 1, offset: 0.35 });
  } else if (fade === "out") {
    frames[1]!.opacity = 0;
    frames.splice(1, 0, { opacity: 1, offset: 0.65 });
  }
  if (!(ms > 0) || typeof flyer.animate !== "function") return Promise.resolve();
  const run = flyer.animate(frames, { duration: ms, easing: EXPAND_EASE, fill: "forwards" });
  return run.finished.then(
    () => undefined,
    () => undefined,
  );
}
