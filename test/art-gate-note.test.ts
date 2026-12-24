// KAL-999: a quick start flashed "Loading the drawings…" over the tab strip for half a second.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { noteUntilArt } from "../src/demo/art-gate.ts";

// Plot's tests have no page: this one holds what the note puts on it.
type Bit = { textContent: string; dataset: Record<string, string>; setAttribute(): void; remove(): void };
let standing: Bit[] = [];
const box = { append: (bit: Bit) => void standing.push(bit) };
const createElement = (): Bit => {
  const bit: Bit = { textContent: "", dataset: {}, setAttribute: () => {}, remove: () => void (standing = standing.filter((each) => each !== bit)) };
  return bit;
};
const note = () => standing.find((bit) => "artGate" in bit.dataset);
beforeEach(() => {
  vi.useFakeTimers();
  standing = [];
  vi.stubGlobal("document", { createElement, head: box, body: box });
  vi.stubGlobal("window", globalThis);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("says nothing when the art lands within half a second", async () => {
  let land = () => {};
  noteUntilArt(new Promise<void>((done) => (land = done)));
  await vi.advanceTimersByTimeAsync(400);
  land();
  await vi.advanceTimersByTimeAsync(1000);
  expect(note()).toBeUndefined();
});

it("shows on a slow load, and never for less than 200 ms", async () => {
  let land = () => {};
  noteUntilArt(new Promise<void>((done) => (land = done)));
  await vi.advanceTimersByTimeAsync(550);
  expect(note()?.textContent).toBe("Loading the drawings…");
  land();
  await vi.advanceTimersByTimeAsync(100);
  expect(note()).not.toBeUndefined();
  await vi.advanceTimersByTimeAsync(100);
  expect(note()).toBeUndefined();
});
