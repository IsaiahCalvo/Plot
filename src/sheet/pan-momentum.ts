/**
 * The glide after a pan drag, copied from Survey's `src/utils/panMomentum.js`
 * (Isaiah's own app; its numbers were measured frame by frame against
 * Drawboard PDF). Let go of a Pan or Space drag while the hand is still moving
 * and the sheet coasts to rest; a slow or careful drag, or one that stops
 * before the button comes up, does not glide.
 *
 * - The glide slows at iOS's rate: 0.998 of its speed kept per ms.
 * - Only the last 50 ms of the drag set the speed; a pause before letting go
 *   fades it out by 140 ms.
 * - A fast flick is carried a little further than the hand moved.
 *
 * Nothing here reads the page: the caller hands in where the view is and how
 * to move it, so the same glide drives the desk's scroll and the plan camera.
 */

const DECAY_TAU_MS = -1 / Math.log(0.998);

const CFG = {
  minStartSpeed: 0.3,
  minRestSpeed: 0.09,
  minFrameMs: 1,
  maxFrameMs: 500,
  minFirstFrameMs: 1000 / 60,
  velocityWindowMs: 50,
  releaseGraceMs: 60,
  releaseIdleMs: 140,
  flickBoostKnee: 0.7,
  flickBoostPower: 0.6,
  flickMaxSpeed: 12,
  stallEpsilonPx: 0.1,
  externalScrollEpsilonPx: 1.5,
} as const;

/** When an input event happened on the performance.now() clock, or now for a bad stamp. */
export function panEventTime(event: { timeStamp?: number } | undefined, now = performance.now()): number {
  const t = Number(event?.timeStamp);
  if (!Number.isFinite(t) || t <= 0 || t > now + 1 || now - t > 1000) return now;
  return t;
}

function decayFactor(dtMs: number): number {
  return Math.exp(-dtMs / DECAY_TAU_MS);
}

/** How far a glide at `speed` px/ms goes in `dtMs`: the exact integral, so frame rate never matters. */
export function glideDistance(speed: number, dtMs: number): number {
  return speed * DECAY_TAU_MS * (1 - Math.exp(-Math.max(0, dtMs) / DECAY_TAU_MS));
}

/** The share of the speed a pause of `idleMs` before letting go leaves. */
export function releaseIdleScale(idleMs: number): number {
  if (!Number.isFinite(idleMs) || idleMs <= CFG.releaseGraceMs) return 1;
  if (idleMs >= CFG.releaseIdleMs) return 0;
  const over = idleMs - CFG.releaseGraceMs;
  return decayFactor(over) * (1 - over / (CFG.releaseIdleMs - CFG.releaseGraceMs));
}

/** The launch speed of a release at `speed`: the same up to the knee, carried further above it. */
export function flickLaunchSpeed(speed: number): number {
  const v = Math.abs(speed);
  if (v <= CFG.flickBoostKnee) return v;
  return Math.min(CFG.flickMaxSpeed, v * (v / CFG.flickBoostKnee) ** CFG.flickBoostPower);
}

type Sample = { x: number; y: number; at: number };

/** Samples a drag and turns its release into a launch speed in px/ms, in the pointer's direction. */
export function createPanVelocityTracker(): {
  start: (x: number, y: number, at: number) => void;
  move: (x: number, y: number, at: number) => void;
  release: (at: number) => { vx: number; vy: number };
} {
  let state: { lastTime: number; samples: Sample[] } | null = null;
  return {
    start(x, y, at) {
      state = { lastTime: at, samples: [{ x, y, at }] };
    },
    move(x, y, at) {
      if (!state) return;
      const { samples } = state;
      samples.push({ x, y, at });
      let drop = 0;
      while (drop < samples.length - 2 && samples[drop + 1]!.at <= at - CFG.velocityWindowMs) drop += 1;
      if (drop) samples.splice(0, drop);
      state.lastTime = at;
    },
    release(at) {
      if (!state) return { vx: 0, vy: 0 };
      const gesture = state;
      state = null;
      const idle = releaseIdleScale(at - gesture.lastTime);
      if (idle <= 0) return { vx: 0, vy: 0 };
      const { samples } = gesture;
      const last = samples[samples.length - 1]!;
      const from = last.at - CFG.velocityWindowMs;
      let anchor = samples[0]!;
      for (let i = samples.length - 2; i >= 0; i -= 1) {
        const a = samples[i]!;
        if (a.at > from) continue;
        const b = samples[i + 1]!;
        const span = b.at - a.at;
        const k = span > 0 ? Math.min(1, (from - a.at) / span) : 1;
        anchor = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, at: a.at + span * k };
        break;
      }
      const dt = last.at - anchor.at;
      if (!(dt > 0)) return { vx: 0, vy: 0 };
      const vx = ((last.x - anchor.x) / dt) * idle;
      const vy = ((last.y - anchor.y) / dt) * idle;
      const speed = Math.hypot(vx, vy);
      if (speed < CFG.minStartSpeed) return { vx: 0, vy: 0 };
      const boost = flickLaunchSpeed(speed) / speed;
      return { vx: vx * boost, vy: vy * boost };
    },
  };
}

/**
 * Runs one glide. `getScroll` says where the view is and `scrollBy` moves it,
 * both in screen px as a scroll offset. An axis that stops moving (an edge)
 * stops gliding, and a move by anyone else (a wheel, a zoom, a Sheet switch)
 * ends the glide on the next frame so it never drags the view off it.
 */
export function createPanGlide(view: {
  getScroll: () => { left: number; top: number };
  scrollBy: (dx: number, dy: number) => void;
  onSettle?: () => void;
  /** False once the view is gone (a Sheet switch rebuilt the desk): the glide stops. */
  alive?: () => boolean;
}): { start: (vx: number, vy: number) => boolean; cancel: () => boolean; running: () => boolean } {
  let handle = 0;
  let vx = 0;
  let vy = 0;
  let last = 0;
  let first = false;
  let written: { left: number; top: number } | null = null;
  const stop = (): void => {
    if (handle) cancelAnimationFrame(handle);
    handle = 0;
    vx = 0;
    vy = 0;
    written = null;
    view.onSettle?.();
  };
  const tick = (frameTime: number): void => {
    handle = 0;
    if (view.alive && !view.alive()) {
      stop();
      return;
    }
    const raw = frameTime - last;
    const dt = Math.min(CFG.maxFrameMs, Math.max(CFG.minFrameMs, first ? Math.max(raw, CFG.minFirstFrameMs) : raw));
    first = false;
    last = frameTime;
    const before = view.getScroll();
    if (written && (Math.abs(before.left - written.left) > CFG.externalScrollEpsilonPx || Math.abs(before.top - written.top) > CFG.externalScrollEpsilonPx)) {
      stop();
      return;
    }
    view.scrollBy(-glideDistance(vx, dt), -glideDistance(vy, dt));
    const after = view.getScroll();
    written = after;
    if (Math.abs(after.left - before.left) < CFG.stallEpsilonPx) vx = 0;
    if (Math.abs(after.top - before.top) < CFG.stallEpsilonPx) vy = 0;
    const decay = decayFactor(dt);
    vx *= decay;
    vy *= decay;
    if (Math.hypot(vx, vy) < CFG.minRestSpeed) {
      stop();
      return;
    }
    handle = requestAnimationFrame(tick);
  };
  return {
    start(releaseVx, releaseVy) {
      if (handle) cancelAnimationFrame(handle);
      handle = 0;
      vx = releaseVx || 0;
      vy = releaseVy || 0;
      written = null;
      if (Math.hypot(vx, vy) < CFG.minRestSpeed) {
        vx = 0;
        vy = 0;
        return false;
      }
      last = performance.now();
      first = true;
      handle = requestAnimationFrame(tick);
      return true;
    },
    cancel() {
      if (!handle) return false;
      stop();
      return true;
    },
    running: () => Boolean(handle),
  };
}
