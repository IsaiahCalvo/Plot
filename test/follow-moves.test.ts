import { afterEach, expect, test, vi } from "vitest";
import { followMoves } from "../src/shell/follow-moves.ts";

/** A page with a clock of its own: `tick` draws one frame, 16 ms on. */
function page() {
  const frames = new Map<number, (now: number) => void>();
  const heard = new Map<string, (event: { type: string; buttons?: number }) => void>();
  let id = 0, now = 0, mutated: (changes: unknown[]) => void = () => {};
  vi.stubGlobal("requestAnimationFrame", (run: (now: number) => void) => { frames.set(++id, run); return id; });
  vi.stubGlobal("cancelAnimationFrame", (one: number) => frames.delete(one));
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("window", undefined);
  vi.stubGlobal("document", { body: {}, addEventListener: (type: string, on: () => void) => heard.set(type, on), removeEventListener: (type: string) => heard.delete(type) });
  vi.stubGlobal("MutationObserver", class { constructor(run: typeof mutated) { mutated = run; } observe() {} disconnect() { mutated = () => {}; } });
  return {
    tick: (times = 1) => { for (let i = 0; i < times; i += 1) { now += 16; const due = [...frames.values()]; frames.clear(); due.forEach((run) => run(now)); } },
    fire: (type: string, buttons = 0) => heard.get(type)?.({ type, buttons }),
    change: (target: unknown) => mutated([{ type: "attributes", target }]),
    waiting: () => frames.size,
  };
}

afterEach(() => vi.unstubAllGlobals());

test("it sleeps once all has been still, and wakes on a wheel", () => {
  const p = page();
  const step = vi.fn();
  followMoves(() => null, step);
  p.tick(60);
  expect(p.waiting()).toBe(0);
  const rested = step.mock.calls.length;
  p.tick(60);
  expect(step).toHaveBeenCalledTimes(rested);
  p.fire("wheel");
  p.tick(3);
  expect(step).toHaveBeenCalledTimes(rested + 3);
});

test("the mouse going by wakes nothing, a drag does", () => {
  const p = page();
  followMoves(() => null, () => {});
  p.tick(60);
  p.fire("pointermove", 0);
  expect(p.waiting()).toBe(0);
  p.fire("pointermove", 1);
  expect(p.waiting()).toBe(1);
});

test("a camera that scales what holds it is followed in the same frame", () => {
  const p = page();
  const node = {} as Element;
  const step = vi.fn();
  followMoves(() => node, step);
  p.tick(60);
  step.mockClear();
  p.change({ contains: () => false });
  expect(step).not.toHaveBeenCalled();
  p.change({ contains: () => true });
  expect(step).toHaveBeenCalledTimes(1);
});

test("stopped, it asks for no more frames", () => {
  const p = page();
  const stop = followMoves(() => null, () => {});
  stop();
  expect(p.waiting()).toBe(0);
  p.fire("wheel");
  expect(p.waiting()).toBe(0);
});
