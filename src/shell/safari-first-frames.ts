/**
 * In Safari a motion's clock starts when it is made, not when its first picture is drawn. A press that also paints a
 * big page takes 150 ms or more, so a side panel's 200 ms glide was over before anyone saw it, and the panel jumped
 * (Survey found it on a slow Mac, KAL-1053; the same here with the two-story school). Chrome and Edge wait by
 * themselves, so this does nothing there.
 *
 * Here each motion stands at its start until that has been on screen for a frame, then runs its whole length: those
 * made by script as they are made, those a style change starts right after the press that changed it.
 */
const PRESSES = ["pointerdown", "pointerup", "click", "keydown"] as const;
/** No frame comes in a hidden tab: a motion never waits longer than this. */
const LONGEST_MS = 1000;

type Motion = Pick<Animation, "playState" | "currentTime" | "pause" | "play" | "effect">;

/** Hold `motion` at its start for two frames. A motion someone stopped, ended or moved meanwhile is left alone. */
export function fromFirstFrame(motion: Motion, win: Pick<Window, "requestAnimationFrame" | "setTimeout"> = window): void {
  const at = motion.currentTime;
  if (motion.playState !== "running" || typeof at !== "number") return;
  const start = Math.min(at, 0);
  motion.pause();
  motion.currentTime = start;
  let done = false;
  const run = (): void => {
    if (done) return;
    done = true;
    if (motion.playState === "paused" && motion.currentTime === start) motion.play();
  };
  win.requestAnimationFrame(() => win.requestAnimationFrame(run));
  win.setTimeout(run, LONGEST_MS);
}

export function bindSafariFirstFrames(win: Window & typeof globalThis = window): void {
  const { document } = win;
  if (!win.navigator.vendor.startsWith("Apple") || typeof document.getAnimations !== "function") return;
  const make = win.Element.prototype.animate;
  win.Element.prototype.animate = function animate(...args) {
    const motion = make.apply(this, args);
    if (!document.hidden) fromFirstFrame(motion, win);
    return motion;
  };
  const seen = new WeakSet<Animation>();
  let waiting = false;
  const styled = (): void => {
    waiting = false;
    if (document.hidden) return;
    for (const motion of document.getAnimations()) {
      if (seen.has(motion) || !("transitionProperty" in motion || "animationName" in motion)) continue;
      seen.add(motion);
      if (motion.effect?.getComputedTiming().iterations !== Infinity) fromFirstFrame(motion, win);
    }
  };
  for (const kind of PRESSES) {
    win.addEventListener(kind, () => {
      if (waiting) return;
      waiting = true;
      win.setTimeout(styled, 0);
    }, true);
  }
}
