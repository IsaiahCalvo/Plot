/**
 * The flight of Title block Expand (title-block-expand.ts): the card lifts off
 * the Sheet where the title block stands, turns level and grows into the
 * middle of the canvas, and goes back the same way. One thing moves: the card
 * itself, fields and all, so nothing is swapped when it lands. Its white
 * backing fades in as it turns (it was a level white box, up before the title
 * block had turned: Isaiah, 2026-12-27), and the Sheet's own strip is out of
 * sight while the card is up (title-block-expand.css).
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

export interface BoxLike {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const r = (value: number): number => Math.round(value * 1000) / 1000;

/**
 * The card's transform `at` of the way (0 to 1) from the Sheet's strip to its
 * own place, about its middle. The turn and the size go evenly. The way across
 * follows the turn, so the end by the paper's edge slides along that edge: a
 * straight way across swung it under the right panel.
 */
export function flightTransform(sheet: Pose, card: Pose, at: number): string {
  const left = 1 - at;
  const turn = (sheet.rot - card.rot) * left;
  const across = Math.abs(sheet.rot - card.rot) > 1 ? 1 - Math.sin((at * Math.PI) / 2) : left;
  const size = card.scale > 0 ? sheet.scale / card.scale : 1;
  return `translate(${r((sheet.cx - card.cx) * across)}px, ${r((sheet.cy - card.cy) * left)}px) rotate(${r(turn)}deg) scale(${r(size + (1 - size) * at)})`;
}

const STEPS = 24;

/** The whole way as keyframes: the browser blends evenly between them, so the curve holds. */
export function flightFrames(sheet: Pose, card: Pose): { transform: string }[] {
  return Array.from({ length: STEPS + 1 }, (_, i) => ({ transform: flightTransform(sheet, card, i / STEPS) }));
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
 * The scale the card shows the title block at: the whole strip across the
 * canvas between the rails, never above `max` (Isaiah, 2026-10-07: "I just
 * said have it fit between the rails"). It is one strip, the Sheet's shape,
 * at every width, and the card never scrolls sideways.
 */
export function expandScale(available: number, layoutWidth: number, max = 1): number {
  if (!(available > 0) || !(layoutWidth > 0)) return 0.1;
  return Math.min(max, available / layoutWidth);
}

/** The flight's length from `--dur-expand`, so reduced motion makes it 0 (tokens.css). */
export function expandDuration(root: Element = document.documentElement): number {
  const raw = getComputedStyle(root).getPropertyValue("--dur-expand").trim();
  const ms = raw.endsWith("ms") ? Number.parseFloat(raw) : Number.parseFloat(raw) * 1000;
  const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return calm || !Number.isFinite(ms) ? 0 : ms;
}

/** Starts and lands gently, and reads the same backwards, so a flight turned round midway keeps its speed. */
export const EXPAND_EASE = "cubic-bezier(0.4, 0, 0.6, 1)";

/** One flight: the card, its white backing and the dim behind it, on one clock. */
export interface Flight {
  /** Resolves when it is over, landed or put away. */
  readonly over: Promise<void>;
  /** Milliseconds into the flight. */
  now(): number;
  cancel(): void;
}

/** Fly the card up from the Sheet, or home. `since` starts it part way, where a flight the other way left off. */
export function fly(card: HTMLElement, scrim: HTMLElement | null, poses: { sheet: Pose; card: Pose }, way: "up" | "home", ms: number, since = 0): Flight | null {
  if (!(ms > 0) || typeof card.animate !== "function") return null;
  const timing = { duration: ms, easing: EXPAND_EASE, fill: "both", direction: way === "up" ? "normal" : "reverse" } as const;
  const fade = [{ opacity: 0 }, { opacity: 1 }];
  const runs = [card.animate(flightFrames(poses.sheet, poses.card), timing), card.animate(fade, { ...timing, pseudoElement: "::before" })];
  if (scrim) runs.push(scrim.animate(fade, timing));
  for (const run of runs) run.currentTime = since;
  return {
    over: Promise.all(runs.map((run) => run.finished)).then(
      () => undefined,
      () => undefined,
    ),
    now: () => Math.min(ms, Number(runs[0]!.currentTime ?? ms)),
    cancel: () => {
      for (const run of runs) run.cancel();
    },
  };
}
