import { describe, expect, it } from "vitest";
import { defaultStencil } from "../src/document/device.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { tileWords } from "../src/sheet/stencil.ts";

/** Every Blocks tile reads as what it is: no two shipped tiles share a name. */
describe("Blocks tile words", () => {
  const stencil = defaultStencil();
  const doc = { stencil } as unknown as PlotDocument;
  const words = stencil.blocks.map((block) => tileWords(doc, block).name);

  it("names the paging boxes for their job, not their shared figure", () => {
    const of = (id: string) => tileWords(doc, stencil.blocks.find((b) => b.id === id)!).name;
    expect([of("block-spk"), of("block-amp"), of("block-pa")]).toEqual(["Speaker", "Amplifier", "Paging adapter"]);
  });

  it("gives each shipped Block its own name", () => {
    expect(new Set(words).size).toBe(words.length);
  });
});
