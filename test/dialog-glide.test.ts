import { afterEach, describe, expect, it, vi } from "vitest";
import { glideDialog } from "../src/shell/dialog-glide.ts";

// KAL-1016: a dialog that gained a line grew in one frame, and all of it jumped. It glides now.
function stage(reduced = false) {
  let changed = (): void => {};
  const classes = new Set<string>();
  const glides: { rows: string[]; ms: number; cancelled: boolean; end: () => void }[] = [];
  vi.stubGlobal("MutationObserver", class { constructor(run: () => void) { changed = run; } observe(): void {} disconnect(): void { changed = () => {}; } });
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => { run(); return 1; });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("window", { matchMedia: () => ({ matches: reduced }) });
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
  vi.stubGlobal("document", { documentElement: {} });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: (name: string) => (name === "--motion-collapse" ? "300ms" : "") }));
  const card = { offsetHeight: 300, animate: () => {} };
  const scrim = {
    classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c), contains: (c: string) => classes.has(c) },
    animate: (frames: { gridTemplateRows: string }[], how: { duration: number }) => {
      const glide = { rows: frames.map((f) => f.gridTemplateRows), ms: how.duration, cancelled: false, end: () => {} };
      glides.push(glide);
      return { cancel: () => { glide.cancelled = true; }, currentTime: 0, effect: { getComputedTiming: () => ({ endTime: how.duration }) }, set onfinish(run: () => void) { glide.end = run; } };
    },
  };
  const stop = glideDialog(scrim as unknown as HTMLElement, card as unknown as HTMLElement);
  return { card, classes, glides, stop, grow: (to: number) => { card.offsetHeight = to; changed(); } };
}
afterEach(() => vi.unstubAllGlobals());

describe("a dialog that changes size", () => {
  it("glides from the old height to the new one, then lets go", () => {
    const s = stage();
    s.grow(372);
    expect(s.glides).toMatchObject([{ rows: ["300px", "372px"], ms: 300 }]);
    expect(s.classes.has("is-gliding")).toBe(true);
    s.glides[0]!.end();
    expect(s.classes.has("is-gliding")).toBe(false);
  });

  it("does nothing for a change that keeps the height, with Reduce motion on, or after it closed", () => {
    const same = stage();
    same.grow(300);
    expect(same.glides).toEqual([]);
    const still = stage(true);
    still.grow(400);
    expect(still.glides).toEqual([]);
    const shut = stage();
    shut.stop();
    shut.grow(400);
    expect(shut.glides).toEqual([]);
  });
});
