import { describe, expect, it } from "vitest";
import { bindSafariFirstFrames, fromFirstFrame } from "../src/shell/safari-first-frames.ts";

const frames = () => {
  const due: Array<() => void> = [];
  const late: Array<() => void> = [];
  return {
    win: { requestAnimationFrame: (fn: () => void) => due.push(fn), setTimeout: (fn: () => void) => late.push(fn) } as unknown as Window,
    frame: () => due.splice(0).forEach((fn) => fn()),
    wait: () => late.splice(0).forEach((fn) => fn()),
  };
};
const motion = (at: number, playState = "running") => {
  const one = { playState, currentTime: at as number | null, effect: null, plays: 0, pause: () => { one.playState = "paused"; }, play: () => { one.playState = "running"; one.plays += 1; } };
  return one;
};
const hold = (one: ReturnType<typeof motion>, clock: ReturnType<typeof frames>) => fromFirstFrame(one as unknown as Animation, clock.win);

// The left panel's 200 ms glide was over before Safari drew its first picture, so the panel jumped open (KAL-1016).
describe("a motion in Safari", () => {
  it("stands at its start until that has been drawn, then runs its whole length", () => {
    const clock = frames(), one = motion(130);
    hold(one, clock);
    expect([one.playState, one.currentTime]).toEqual(["paused", 0]);
    clock.frame();
    expect(one.playState).toBe("paused");
    clock.frame();
    expect(one.playState).toBe("running");
    clock.wait();
    expect(one.plays).toBe(1);
  });

  it("runs all the same when no frame comes, and leaves alone one that was ended or stopped", () => {
    const hidden = frames(), one = motion(0);
    hold(one, hidden);
    hidden.wait();
    expect(one.playState).toBe("running");
    const clock = frames(), ended = motion(0);
    hold(ended, clock);
    ended.playState = "idle";
    clock.frame();
    clock.frame();
    expect(ended.plays).toBe(0);
    const stopped = motion(40, "paused");
    hold(stopped, frames());
    expect(stopped.currentTime).toBe(40);
  });

  it("is left to the browser in Chrome and Edge", () => {
    const animate = () => undefined;
    const win = { navigator: { vendor: "Google Inc." }, document: { getAnimations: () => [] }, Element: { prototype: { animate } } };
    bindSafariFirstFrames(win as unknown as Window & typeof globalThis);
    expect(win.Element.prototype.animate).toBe(animate);
  });
});
