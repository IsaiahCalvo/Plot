// The test site's drawing art lands after the first screen. The idle pass that
// reads every page's printed words drew the wall layouts before it had, and
// Isaiah saw 'No symbol "keyBubble"' (2026-10-21). Before the art the pages
// read as no words; when it lands they are drawn again.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

const art = vi.hoisted(() => ({ ready: false, generation: 0 }));
vi.mock("../src/document/typical-gen/art.ts", async (load) => {
  const real = await load<typeof import("../src/document/typical-gen/art.ts")>();
  return { ...real, artReady: () => art.ready, artGeneration: () => art.generation };
});

const { setPrintedWords, warmSetPrintedWords } = await import("../src/document/set-printed-words.ts");
const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");

describe("the set's printed words before the drawing art lands", () => {
  const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));

  it("draws no page and throws nothing, then draws them all once the art is here", () => {
    expect(warmSetPrintedWords(school, () => true)).toBe(true);
    expect(setPrintedWords(school)).toEqual([]);
    art.ready = true;
    art.generation = 1;
    const words = setPrintedWords(school);
    expect(words.length).toBeGreaterThan(100);
  });
});
